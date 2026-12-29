// v13.6: peso para empezar en un ejercicio que nunca has hecho, según otro que ya haces. Nunca se llena solo, dice de dónde sale,
// se puede elegir otro de referencia y se apaga en Ajustes. En lo que ya haces no cambia nada.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const casos = []; const ok = (n, c, info) => casos.push((c ? '✓ ' : '✗ ') + n + (info !== undefined ? ' · ' + JSON.stringify(info).slice(0, 500) : ''));
const dm = n => { const d = new Date(); d.setDate(d.getDate() + n); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); };
const kd = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const NM = 'Push: Press de banca con mancuernas', MAQ = 'Push: Press de hombro en máquina', BAR = 'Push: Press militar con barra, de pie', ADU = 'Push: Encogimientos en máquina';
function datos() {
  const D = JSON.parse(JSON.stringify(require('./datos.js'))); D.scriptVersion = '9.4'; D.motorFirma = require('../../motor.js').firmaProgresion(); D.maquinas = [];
  D.exercises.forEach(e => { e.hist.forEach(h => { h.d = dm(-5); }); if (e.anterior.length) e.lastWhen = dm(-5); });
  const mold = D.exercises.find(e => e.name === 'Push: Elevaciones laterales'), nuevo = (name, o) => D.exercises.push(Object.assign(JSON.parse(JSON.stringify(mold)), { name, ejercicio: name.slice(6), min: 8, max: 12, step: 5, paso: 5, pasoFijo: true, inc: 5,
    anterior: [], hist: [], ultE1: null, best: null, bestCarga: null, repsEn: {}, lastWhen: '', prog: null, up: false, sugerido: null, hint: '', variante: '', ajuste: '', notaUlt: '', rirUlt: null, sets: [1, 2, 3].map(() => ({ w: '', r: 12, t: 'T' })) }, o));
  nuevo(NM, { modalidad: 'Mancuerna', howTo: 'Una mancuerna', mult: 1, barra: 0 });
  nuevo(MAQ, { modalidad: 'Placas', howTo: 'Placa de la máquina', mult: 1, barra: 0, paso: 10, step: 10 });
  nuevo(BAR, { modalidad: 'Barra', howTo: 'Por lado, sin la barra', mult: 2, barra: 45, paso: 2.5, step: 2.5, inc: 2.5 });
  nuevo(ADU, { modalidad: 'Placas', howTo: 'Placa de la máquina', mult: 1, barra: 0 });
  return D;
}
async function abrir(b, D, extra) {
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, deviceScaleFactor: process.env.FOTOS ? 2 : 1, colorScheme: process.env.CLARO ? 'light' : 'dark' }), ops = [];
  await ctx.addInitScript(([d, x]) => {
    if (localStorage.getItem('gym_api')) return;
    localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', JSON.stringify('demo'));
    localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); localStorage.setItem('gym_data', JSON.stringify(d));
    Object.keys(x || {}).forEach(k => localStorage.setItem(k, JSON.stringify(x[k])));
  }, [D, extra]);
  await ctx.route('https://script.google.com/**', r => { const q = JSON.parse(r.request().postData() || '{}');
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: q.action === 'data' ? D : q.action === 'batch' ? q.args[0].map(o => { ops.push(o); return { id: o.id, ok: true }; }) : [] }) }); });
  const p = await ctx.newPage(); const errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(1200);
  return { ctx, p, errs, ops };
}
(async () => {
  const b = await chromium.launch(), foto = (p, n) => process.env.FOTOS ? p.screenshot({ path: process.env.FOTOS + '/' + n + '.png' }) : null;
  try {
    const D = datos(), { ctx, p, errs } = await abrir(b, D);
    const caja = n => p.locator(`[id="ex-${n}"] .sug.ini`), ver = async n => { await p.evaluate(n => { TAB = 'Entrenar'; GRUPO = 'Push'; GRUPO_MANUAL = true; GRUPO_DIA = hoy(); OPEN = n; pintarEntrenar(); irA(n); }, n); await p.waitForTimeout(450); };
    const pesos = n => p.evaluate(n => state[n].sets.filter(s => s.t !== 'C').map(s => s.w), n);
    await p.evaluate(() => document.querySelectorAll('nav button').forEach(x => { if (/Entrenar/.test(x.textContent)) x.click(); })); await p.waitForTimeout(400);
    // 1. Ejercicio nuevo: mancuernas desde la barra
    await ver(NM);
    const t = await caja(NM).innerText(), r = await p.evaluate(n => pesoInicio(exDe(n)), NM);
    ok('Nuevo con mancuernas: sale el rango', /Para empezar: \d+(\.\d+)? a \d+(\.\d+)? lb/.test(t), t);
    ok('Dice cómo se anota y de cuál sale', /Una mancuerna/.test(t) && /Según tu Press de banca plano con barra/.test(t), t);
    ok('El rango es razonable para 161 lb de fuerza en barra', r.lo >= 35 && r.hi <= 55 && r.hi > r.lo, [r.lo, r.hi]);
    ok('El consejo general no se repite aparte', !/Elige un peso que te deje/.test(await p.locator(`[id="ex-${NM}"]`).innerText()));
    ok('No se llena solo', (await pesos(NM)).every(w => w === ''));
    await foto(p, '1-nuevo');
    // 2. De dónde sale y elegir otro
    await caja(NM).locator('.lnk').click(); await p.waitForTimeout(350);
    const h = await p.locator('#sheet').innerText(), filas = p.locator('#sheet .ini-de button');
    ok('«De dónde sale»: la lista de referencias y que es una estimación', await filas.count() >= 3 && /estimación/.test(h) && /Última: /.test(h), await filas.count());
    ok('La que se usa está marcada', await p.locator('#sheet .ini-de button[aria-pressed="true"]').count() === 1 && /Press de banca plano/.test(await p.locator('#sheet .ini-de button.on').innerText()));
    ok('Los asistidos no cuentan como referencia', !/asistid/i.test(await p.locator('#sheet .ini-de').innerText()));
    ok('Sin etiquetas a la vista', !/<\/?(b|div|span|small)/.test(h));
    ok('Nada se sale de la pantalla', await p.evaluate(() => [...document.querySelectorAll('#sheet .ini-de button')].every(x => x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().right <= innerWidth)));
    await foto(p, '2-de-donde');
    await filas.nth(1).click(); await p.waitForTimeout(250);
    const otro = await p.evaluate(n => pesoInicio(exDe(n)).ref.ej.name, NM);
    ok('Elegir otro cambia el cálculo y se recuerda', otro !== r.ref.ej.name && await p.evaluate(n => LS.get('gym_teorico', {})[n], NM) === otro, otro);
    await p.locator('#sheet .btn', { hasText: 'Listo' }).click(); await p.waitForTimeout(300);
    ok('La tarjeta ya dice el otro', (await caja(NM).innerText()).includes(otro.slice(6)));
    // 3. Usar
    const lo = await p.evaluate(n => pesoInicio(exDe(n)).lo, NM);
    await caja(NM).locator('.btn').click(); await p.waitForTimeout(250);
    ok('«Usar» pone el peso bajo en las series', (await pesos(NM)).every(w => w === lo), [lo, await pesos(NM)]);
    await p.evaluate(n => { marcar(n, state[n].sets.findIndex(s => s.t !== 'C')); }, NM); await p.waitForTimeout(300);
    ok('Con una serie hecha el recuadro se quita', await caja(NM).count() === 0);
    // 4. Máquina: lo ambiguo se entiende por el peso; barra por lado
    await ver(MAQ); const m = await caja(MAQ).innerText(); const rm = await p.evaluate(n => { const x = pesoInicio(exDe(n)); return [x.lo, x.hi, x.ref.nivel, x.ref.eq]; }, MAQ);
    ok('Máquina de hombro: sale de tu press militar, que se entiende como máquina', /Press militar \(máquina o mancuernas\)/.test(m) && rm[3] === 'P' && rm[0] >= 60 && rm[1] <= 100, [m, rm]);
    await foto(p, '3-maquina');
    await ver(BAR); const bt = await caja(BAR).innerText(), rb = await p.evaluate(n => { const x = pesoInicio(exDe(n)); return [x.lo, x.hi]; }, BAR);
    ok('Barra: por lado, sin contar la barra', /Por lado/.test(bt) && rb[1] < 35, [bt, rb]);
    await p.evaluate(n => setUnit(n, 'kg'), BAR); await p.waitForTimeout(300);
    ok('En kg también', / kg/.test(await caja(BAR).innerText()), await caja(BAR).innerText());
    await p.evaluate(n => setUnit(n, 'lb'), BAR); await p.waitForTimeout(200);
    // 5. Sin comparación o ya hecho: como antes
    await ver(ADU);
    ok('Sin nada parecido no inventa: el consejo de siempre', await caja(ADU).count() === 0 && /Elige un peso que te deje 8–12/.test(await p.locator(`[id="ex-${ADU}"]`).innerText()));
    await ver('Push: Elevaciones laterales');
    ok('En lo que ya haces no sale', await caja('Push: Elevaciones laterales').count() === 0);
    // 6. Ajustes
    await p.evaluate(() => { abrirAjustes(); }); await p.waitForTimeout(500);
    const tog = p.locator('[aria-label="Peso para empezar"], [aria-label^="Peso para empezar"]').first();
    ok('Está en Ajustes, encendido', await tog.count() === 1 && await tog.getAttribute('aria-checked') === 'true');
    await p.evaluate(() => { setAjuste('pesoInicio', false); cerrarModal(); }); await ver(MAQ);
    ok('Apagado, no sale', await caja(MAQ).count() === 0);
    await p.evaluate(() => { setAjuste('pesoInicio', true); setAjuste('sencillo', true); }); await ver(MAQ);
    ok('Modo sencillo: también, y la instrucción apunta a él', await caja(MAQ).count() === 1 && /con el peso de abajo/.test(await p.locator(`[id="ex-${MAQ}"] .facil`).innerText()));
    ok('Sin errores', !errs.length, errs); await ctx.close();

    // 7. Otra máquina del mismo ejercicio, todavía sin usar
    const E = datos(), L = 'Push: Extensión de tríceps en polea', e = E.exercises.find(x => x.name === L);
    E.maquinas = [{ id: 'm1', n: 'La vieja', ej: [L] }, { id: 'm2', n: 'La nueva', ej: [L] }];
    e.sesiones = [{ u: 's1', k: kd(-5), unit: 'lb', m: 'm1', notas: '', s: [[90, 12, 'T', null], [90, 12, 'T', 8]] }];
    const z = await abrir(b, E, { gym_maq_sel: { [L]: 'm2' } });
    await z.p.evaluate(n => { TAB = 'Entrenar'; GRUPO = 'Push'; OPEN = n; pintarEntrenar(); }, L); await z.p.waitForTimeout(400);
    const q = await z.p.locator(`[id="ex-${L}"] .sug.ini`).innerText().catch(() => '');
    ok('Máquina nueva: orienta tu otra máquina y avisa que pesa distinto', /otra máquina/.test(q) && /Cada máquina pesa distinto/.test(q), q);
    await z.p.evaluate(n => elegirMaquina(n, 'm1'), L); await z.p.waitForTimeout(300);
    ok('En la que ya usas no sale', await z.p.locator(`[id="ex-${L}"] .sug.ini`).count() === 0);
    ok('Sin errores (máquinas)', !z.errs.length, z.errs); await z.ctx.close();

    // 8. Elegir qué entreno: el renglón lo dice
    const y = await abrir(b, datos());
    const fila = await y.p.evaluate(n => detalleFila(exDe(n)), NM);
    ok('En la rutina del día: «primera vez: 40 a 50 lb»', /primera vez: \d+(\.\d+)? a \d+(\.\d+)? lb/.test(fila), fila); await y.ctx.close();
  } catch (e) { ok('La prueba terminó', false, String(e).slice(0, 400)); }
  await b.close(); console.log(casos.join('\n')); process.exit(casos.some(c => c[0] === '✗') ? 1 : 0);
})();
