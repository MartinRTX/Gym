// v11.4: «Tus ejercicios» arriba (los que más haces en 8 semanas, o en el orden que tú pongas) y «Más ejercicios» plegado abajo.
// Editor para ordenar, quitar y agregar (con sugeridos). Datos ficticios: las fechas se arman contra hoy.
const BASE = process.env.E2E_URL || 'http://localhost:8770/';
const { chromium } = require('playwright');
const res = []; const ok = (n, c, x) => res.push((c ? '✓ ' : '✗ ') + n + (x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 300) : ''));
const pad = n => String(n).padStart(2, '0');
const hace = d => { const f = new Date(); f.setDate(f.getDate() - d); return pad(f.getDate()) + '/' + pad(f.getMonth() + 1); };
(async () => {
  const b = await chromium.launch();
  const DATA = JSON.parse(JSON.stringify(require('./datos.js')));
  // Pull: curl invertido 5 veces, dominadas 4, pullover 2 (la última hace 3 días), remo en máquina 2 (la última hace 20): el resto nunca
  const uso = { 'Curl invertido con barra': [2, 9, 16, 23, 30], 'Dominadas asistidas': [2, 9, 16, 30], 'Pullover en polea': [3, 40], 'Remo en máquina': [20, 50], 'Jalón al pecho, agarre neutro': [70] };
  DATA.exercises.forEach(e => {
    if (e.group !== 'Pull') return;
    const d = uso[e.ejercicio] || [];
    e.hist = d.slice().reverse().map(x => ({ d: hace(x), e1: 100 }));
    e.lastWhen = d.length ? hace(d[0]) : ''; if (!d.length) e.anterior = [];
  });
  const base = DATA.exercises.find(e => e.ejercicio === 'Curl martillo');
  DATA.exercises.push(Object.assign(JSON.parse(JSON.stringify(base)), { name: 'Pull: Pájaros en máquina', ejercicio: 'Pájaros en máquina', musculo: 'Hombro', bloque: 'B', hist: [], anterior: [], lastWhen: '', uid: 'pajaros' }));
  DATA.sugGrupo = 'Pull';
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([d]) => { if (location.protocol === 'about:') return; localStorage.setItem('gym_api', JSON.stringify('https://script.google.com/macros/s/MOCK/exec')); localStorage.setItem('gym_key', '"demo"');
    localStorage.setItem('gym_data', JSON.stringify(d)); localStorage.setItem('gym_bienvenida', 'true'); localStorage.setItem('gym_tour', 'true'); }, [DATA]);
  await ctx.route('https://script.google.com/**', r => { let x = {}; try { x = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, result: x.action === 'data' ? DATA : x.action === 'batch' ? x.args[0].map(o => ({ id: o.id, ok: true })) : [] }) }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForTimeout(1500);
  const vista = () => p.evaluate(() => {
    const h2 = [...document.querySelectorAll('#entCuerpo > h2')].find(x => /Tus ejercicios/.test(x.textContent));
    const mis = []; let n = h2 ? h2.nextElementSibling : null;
    while (n && n.classList.contains('ex')) { mis.push(n.querySelector('.ttl, .nm, h3, b') ? n.querySelector('.ttl, .nm, h3, b').textContent.trim() : n.id); n = n.nextElementSibling; }
    const mas = [...document.querySelectorAll('#entCuerpo details.sec')].find(x => /Más ejercicios/.test(x.querySelector('summary').textContent));
    return { h2: !!h2, mis: mis, nMis: mis.length, mas: mas ? { abierto: mas.open, n: mas.querySelectorAll('.ex').length } : null };
  });
  await p.evaluate(() => { verTab('Entrenar'); elegirGrupo('Pull'); }); await p.waitForTimeout(400);
  const orden = await p.evaluate(() => ordenGrupo('Pull').map(s => s.map(e => e.ejercicio)));
  ok('Tus ejercicios: los que más haces arriba (curl invertido 5, dominadas 4…)', JSON.stringify(orden[0]) === JSON.stringify(['Curl invertido con barra', 'Dominadas asistidas', 'Pullover en polea', 'Remo en máquina']), orden[0]);
  ok('Lo de hace más de 8 semanas y lo que nunca haces se va a «Más ejercicios»', orden[1].includes('Jalón al pecho, agarre neutro') && orden[1].includes('Pájaros en máquina') && orden[1].includes('Curl martillo'), orden[1]);
  const v = await vista();
  ok('En pantalla: «Tus ejercicios» arriba con sus 4 y «Más ejercicios» plegado', v.h2 && v.nMis === 4 && v.mas && !v.mas.abierto && v.mas.n === orden[1].length, v);
  ok('«Siguiente» sale de tus ejercicios, no de los de abajo', await p.evaluate(() => siguiente('Pull', '') === 'Pull: Curl invertido con barra'));
  const rack = await p.evaluate(() => ({ ps: porSesion('Pull'), hoy: document.querySelector('.hoy') ? document.querySelector('.hoy').textContent : '' }));
  ok('El rack de Hoy cuenta lo que sueles hacer por sesión (mín. 3), no toda la lista', rack.ps === 3 && /3 ejercicios/.test(rack.hoy), rack);

  // Editor
  await p.evaluate(() => editarMis('Pull')); await p.waitForTimeout(250);
  const ed = await p.evaluate(() => ({ filas: [...document.querySelectorAll('#sheet .mis-f:not(.mis-add) .mis-t b')].map(x => x.textContent),
    add: [...document.querySelectorAll('#sheet .mis-add .mis-t')].map(x => x.innerText.replace(/\s+/g, ' ')) }));
  ok('Editor: tus 4 en su orden con cuántas veces los hiciste', ed.filas.length === 4 && ed.filas[0] === 'Curl invertido con barra', ed);
  ok('Editor: Pájaros en máquina sale primero en Agregar como sugerido (hombro posterior)', /^Pájaros en máquina Sugerido Hombro posterior/.test(ed.add[0] || ''), ed.add.slice(0, 2));
  // Bajar curl invertido, quitar remo en máquina y agregar pájaros
  await p.evaluate(() => moverMis(0, 1)); await p.evaluate(() => quitarMis(3)); await p.evaluate(() => agregarMis('Pull: Pájaros en máquina'));
  await p.evaluate(() => guardarMis()); await p.waitForTimeout(300);
  const o2 = await p.evaluate(() => ordenGrupo('Pull')[0].map(e => e.ejercicio));
  ok('Al guardar: tu orden manda, lo quitado baja y lo agregado aparece', JSON.stringify(o2) === JSON.stringify(['Dominadas asistidas', 'Curl invertido con barra', 'Pullover en polea', 'Pájaros en máquina']), o2);
  ok('Se guarda en el celular (gym_mis)', await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('gym_mis')); return m.Pull.orden.length === 4 && m.Pull.quitados.includes('Pull: Remo en máquina'); }));
  // Un ejercicio nuevo que empiezas a hacer se suma solo al final (sin tocar tu orden); lo que quitaste no regresa
  await p.evaluate(() => { const e = DATA.exercises.find(x => x.ejercicio === 'Curl martillo'); e.hist = [{ d: '01/01', e1: 1 }]; e.anterior = [{ w: 20, r: 12, t: 'T' }]; e.lastWhen = (() => { const f = new Date(); return String(f.getDate()).padStart(2, '0') + '/' + String(f.getMonth() + 1).padStart(2, '0'); })(); });
  const o3 = await p.evaluate(() => ordenGrupo('Pull')[0].map(e => e.ejercicio));
  ok('Lo nuevo que haces se agrega solo al final; lo que quitaste no regresa', o3[4] === 'Curl martillo' && !o3.includes('Remo en máquina'), o3);
  // Otro grupo no se toca
  ok('Push sigue en automático', await p.evaluate(() => ordenGrupo('Push')[0].length > 0 && !JSON.parse(localStorage.getItem('gym_mis')).Push));
  // Volver al automático
  await p.evaluate(() => { editarMis('Pull'); }); await p.waitForTimeout(150);
  await p.evaluate(() => misAutomatico()); await p.waitForTimeout(200);
  const o4 = await p.evaluate(() => ordenGrupo('Pull')[0].map(e => e.ejercicio));
  ok('«Volver al orden automático» regresa a por frecuencia', o4[0] === 'Curl invertido con barra' && o4.includes('Remo en máquina') && !o4.includes('Pájaros en máquina'), o4);
  // Sin historial en un grupo: lo recomendado del plan
  await p.evaluate(() => DATA.exercises.filter(e => e.group === 'Legs').forEach(e => { e.hist = []; e.anterior = []; }));
  ok('Sin historial: arriba lo recomendado del plan (como antes)', await p.evaluate(() => { const s = ordenGrupo('Legs'); return s[0].length > 0 && s[0].every(e => e.bloque === DATA.bloquePara.Legs); }));
  ok('Botón «✎ Ordenar» junto a Tus ejercicios', await p.evaluate(() => { elegirGrupo('Pull'); return [...document.querySelectorAll('#entCuerpo [data-click="editarMis"]')].length >= 1; }));
  ok('Sin errores de página', !errs.length, errs);
  await b.close();
  console.log(res.join('\n'));
})();
