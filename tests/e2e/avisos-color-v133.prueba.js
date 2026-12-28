// v13.3: cada aviso con la hora que tú elijas, y el color de énfasis de la app (cuadro, brillo y código).
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const DATA = require('./datos.js');
const res = []; const ok = (n, c, x) => res.push((c ? '✓ ' : '✗ ') + n + (x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 300) : ''));
const foto = async (p, k) => { if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/c-' + k + '.png' }); };
async function pagina(b, o) {
  const ctx = await b.newContext({ viewport: { width: o.w || 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: o.tema || 'light', timezoneId: 'America/Hermosillo', locale: 'es-MX' });
  await ctx.addInitScript(d => {
    if (!localStorage.getItem('gym_data')) { localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
      localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); }
    window.__notis = [];
    window.Capacitor = { isNativePlatform: () => true, addListener: () => ({}), nativePromise: (q, m, a) => { if (m === 'schedule') window.__notis = a.notifications.map(n => ({ id: n.id, h: new Date(n.schedule.at).getHours(), m: new Date(n.schedule.at).getMinutes(), dow: new Date(n.schedule.at).getDay() }));
      return Promise.resolve(m === 'estado' ? { ok: true, apk: '13.0', soloPeso: true } : {}); } };
  }, DATA);
  await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? DATA : [] }) }); });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.clock.install({ time: new Date('2026-10-27T10:00:00-07:00') });
  await p.goto(BASE); await p.waitForTimeout(1300);
  return p;
}
const css = (p, v) => p.evaluate(v => getComputedStyle(document.documentElement).getPropertyValue(v).trim().toUpperCase(), v);
async function horas(b) {
  const p = await pagina(b, {}), S = p.locator('#sheet');
  await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(300);
  const hora = t => S.locator('input[aria-label="Hora de: ' + t + '"]'), de = f => p.evaluate(() => window.__notis).then(l => l.filter(f));
  ok('De fábrica: peso y cintura 5:00, proteína 18:00, calorías 21:00', (await Promise.all(['Pesarte', 'Medir tu cintura', 'Proteína', 'Calorías'].map(t => hora(t).inputValue()))).join() === '05:00,05:00,18:00,21:00');
  await hora('Proteína').scrollIntoViewIfNeeded(); await foto(p, 'avisos');
  await hora('Pesarte').fill('06:45'); await p.waitForTimeout(200);
  let l = await de(n => n.id >= 70 && n.id <= 76); ok('Pesarte a las 6:45: los avisos se vuelven a programar', l.length === 6 && l.every(n => n.h === 6 && n.m === 45), l);
  l = await de(n => n.id === 90); ok('La cintura sigue en su hora', l.length === 1 && l[0].h === 5 && l[0].dow === 0, l);
  await hora('Medir tu cintura').fill('08:15'); await p.waitForTimeout(200);
  l = await de(n => n.id === 90); ok('Cintura el domingo a las 8:15', l.length === 1 && l[0].h === 8 && l[0].m === 15 && l[0].dow === 0, l);
  await hora('Proteína').fill('16:30'); await p.waitForTimeout(200);
  l = await de(n => n.id >= 80 && n.id <= 86); ok('Proteína a las 16:30', l.length >= 2 && l.every(n => n.h === 16 && n.m === 30), l);
  ok('La tarjeta de proteína también sale desde esa hora', await p.evaluate(() => { setAjuste('hora_avisoProt', '09:00'); const a = !!String(tarjetaProt6()); setAjuste('hora_avisoProt', '16:30'); return a && !String(tarjetaProt6()); }));
  await S.locator('[role=switch][aria-label="Pesarte"]').click(); await p.waitForTimeout(200);
  ok('Apagado: sin hora y sin avisos', await hora('Pesarte').count() === 0 && !(await de(n => n.id >= 70 && n.id <= 76)).length);
  await S.locator('[role=switch][aria-label="Pesarte"]').click(); await p.waitForTimeout(200);
  ok('Al prenderlo recuerda tu hora', await hora('Pesarte').inputValue() === '06:45');
  await p.reload(); await p.waitForTimeout(1300); await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(200);
  ok('Las horas se quedan al volver a abrir', await hora('Medir tu cintura').inputValue() === '08:15');
  await hora('Pesarte').fill(''); await p.waitForTimeout(200);
  ok('Hora borrada: regresa la de siempre', await hora('Pesarte').inputValue() === '05:00');
  ok('Una hora dañada no rompe nada', await p.evaluate(() => { setAjuste('hora_avisoPeso', '99:99'); const h = horaAviso('avisoPeso'); LS.del('gym_cfg_hora_avisoPeso'); return h; }) === '05:00');
  ok('Reloj: dormir y semana usan su hora', await p.evaluate(() => { setAjuste('hora_avisoDormir', '23:20'); const d = aLaHora(new Date(), 'avisoDormir'); return d.getHours() * 60 + d.getMinutes(); }) === 1400);
  ok('Sin errores (horas)', !p.errs.length, p.errs); await p.context().close();
}
async function color(b, tema, w) {
  const p = await pagina(b, { tema, w }), S = p.locator('#sheet'), q = tema + ' ' + (w || 412) + ': ';
  ok(q + 'de fábrica, el azul de siempre', await css(p, '--pri') === '#00AFF2' && !(await p.evaluate(() => document.documentElement.getAttribute('style'))));
  await p.evaluate(() => abrirAjustes()); await p.waitForTimeout(200); await S.locator('.aj-fila', { hasText: 'Color de énfasis' }).click(); await p.waitForTimeout(400);
  ok(q + 'abre con tu color', await p.locator('#clHex').inputValue() === '#00AFF2' && await p.locator('#clRgb1').inputValue() === '175'); await foto(p, 'color-' + tema + (w || ''));
  const c = await p.locator('#clCampo').boundingBox(), br = await p.locator('#clBrillo').boundingBox();
  await p.mouse.move(c.x + c.width * 0.1, c.y + c.height * 0.5); await p.mouse.down(); await p.mouse.move(c.x + c.width / 3, c.y + 1, { steps: 4 });
  const vivo = await css(p, '--pri'); await p.mouse.up();
  const [r, g, bl] = (await p.locator('#clHex').inputValue()).match(/[0-9A-F]{2}/g).map(x => parseInt(x, 16));
  ok(q + 'arrastrar en el cuadro pinta la app al momento (verde)', g > 200 && r < 60 && bl < 60 && vivo !== '#00AFF2', [r, g, bl, vivo]);
  await p.mouse.click(br.x + br.width / 2, br.y + br.height / 2); await p.waitForTimeout(100);
  const g2 = Number(await p.locator('#clRgb1').inputValue()); ok(q + 'la barra le baja el brillo', g2 > 95 && g2 < 140, g2);
  await p.locator('#clHex').fill('e0245e'); await p.locator('#clHex').blur(); await p.waitForTimeout(100);
  ok(q + 'código a mano, sin #', await css(p, '--pri') === '#E0245E' && await p.locator('#clRgb0').inputValue() === '224'); await foto(p, 'color-rosa-' + tema + (w || ''));
  await p.locator('#clRgb2').fill('300'); await p.locator('#clRgb2').blur(); ok(q + 'RGB: más de 255 queda en 255', await p.locator('#clHex').inputValue() === '#E024FF');
  await p.locator('#clHex').fill('hola'); await p.locator('#clHex').blur(); ok(q + 'código que no existe: regresa el que estaba', await p.locator('#clHex').inputValue() === '#E024FF');
  await p.locator('#clBrillo').focus(); await p.keyboard.press('ArrowDown'); ok(q + 'con teclado también', await p.locator('#clHex').inputValue() !== '#E024FF');
  const raro = tema === 'dark' ? '#000000' : '#FFFFFF';
  await p.locator('#clHex').fill(raro); await p.locator('#clHex').blur(); ok(q + 'si no se vería, se ajusta y se dice', /casi no se distingue/.test(await p.locator('#clNota').innerText()) && await css(p, '--pri') !== raro);
  const mal = await p.evaluate(() => ({ ancho: $('sheet').scrollWidth - $('sheet').clientWidth, chicos: [...document.querySelectorAll('#sheet button, #sheet input, #clBrillo')].filter(x => x.getBoundingClientRect().height < 43.5 || x.getBoundingClientRect().width < 43.5).map(x => x.id || x.textContent) }));
  ok(q + 'nada cortado y todo de 44 px', mal.ancho <= 0 && !mal.chicos.length, mal);
  await p.locator('#clHex').fill('#E0245E'); await p.locator('#clHex').blur();
  await p.reload(); const al = await css(p, '--pri'); await p.waitForTimeout(1200); ok(q + 'se queda al volver a abrir', al === '#E0245E'); await foto(p, 'inicio-' + tema + (w || ''));
  await p.evaluate(() => abrirColor()); await p.waitForTimeout(200); await S.locator('button', { hasText: 'Volver al azul' }).click();
  ok(q + 'volver al azul de siempre', await css(p, '--pri') === '#00AFF2' && await p.evaluate(() => LS.get('gym_color', null)) === null);
  ok(q + 'sin errores', !p.errs.length, p.errs); await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await horas(b); await color(b, 'light'); await color(b, 'dark', 320);
  await b.close(); console.log(res.join('\n'));
})();
