// El entrenador (plan.js): metas y rutina para muchas combinaciones de respuestas. node --test tests/plan.test.js
const { test } = require('node:test'), assert = require('node:assert/strict');
const P = require('../plan.js'), ANIM = require('../animaciones.js');
const base = { objetivo: 'musculo', nombre: 'Ana', edad: 28, sexo: 'm', talla: 165, peso: 62, cuerpo: 1, meta: 1, pesoMeta: 64, zonas: [], exp: 0, dias: [1, 2, 4, 5], min: 60, equipo: 'c', molestias: [], medico: false, actividad: 0 };
const con = o => Object.assign({}, base, o), ej = n => P.CATALOGO.find(e => e.ejercicio === n);

test('toda combinación de días, tiempo, equipo, nivel y objetivo da una rutina que cabe en el tiempo', () => {
  for (const n of [1, 2, 3, 4, 5, 6]) for (const min of [30, 45, 60, 90]) for (const equipo of 'cpm') for (const exp of [0, 1, 2]) for (const objetivo of ['musculo', 'grasa', 'fuerza', 'condicion']) {
    const p = con({ dias: [1, 2, 3, 4, 5, 6].slice(0, n), min, equipo, exp, objetivo }), r = P.rutina(p), id = JSON.stringify({ n, min, equipo, exp, objetivo });
    assert.equal(r.semana.length, n, id);
    r.sesiones.forEach(s => {
      assert.ok(s.ejercicios.length >= 3, id + ' ' + s.nombre + ' con ' + s.ejercicios.length);
      assert.ok(s.min <= min + 2, id + ' ' + s.nombre + ' dura ' + s.min);
      assert.equal(new Set(s.ejercicios.map(x => x.ejercicio)).size, s.ejercicios.length, id + ' repetido');
      s.ejercicios.forEach(x => { assert.ok(ej(x.ejercicio).eq.includes(equipo), id); assert.ok(x.series >= 2 && x.series <= 5 && x.min < x.max, id); });
    });
  }
});
test('ninguna molestia deja un ejercicio que la carga, y siempre quedan ejercicios', () => {
  for (const m of ['cuello', 'hombro', 'codo', 'muneca', 'espalda', 'cadera', 'rodilla', 'tobillo']) for (const equipo of 'cpm') for (const n of [2, 3, 4, 5, 6])
    P.rutina(con({ molestias: [m], equipo, dias: [1, 2, 3, 4, 5, 6].slice(0, n) })).sesiones.forEach(s => {
      assert.ok(s.ejercicios.length >= 2, m + equipo + n + ' ' + s.nombre);
      s.ejercicios.forEach(x => assert.ok(!ej(x.ejercicio).ev.includes(m), m + ' ' + x.ejercicio));
    });
});
test('lo que quieres mejorar lleva más series por semana', () => {
  const series = (p, g) => P.rutina(p).sesiones.reduce((a, s) => a + s.ejercicios.filter(x => P.GRUPOS[g].includes(x.tipo)).reduce((b, x) => b + x.series, 0), 0);
  Object.keys(P.GRUPOS).forEach(g => assert.ok(series(con({ zonas: [g] }), g) > series(base, g), g));
});
test('quien empieza no recibe barra si hay otra opción; con experiencia sí', () => {
  const niv = exp => P.rutina(con({ exp })).sesiones.flatMap(s => s.ejercicios).filter(x => ej(x.ejercicio).niv).length;
  assert.equal(niv(0), 0); assert.ok(niv(2) >= 3);
});
test('calorías: bajar recorta, subir suma, y nunca menos que en reposo', () => {
  const g = o => P.metas(con(o));
  assert.ok(g({ pesoMeta: 55, objetivo: 'grasa' }).k < g({}).gasto); assert.ok(g({ pesoMeta: 66 }).k > g({}).gasto);
  const chica = g({ talla: 150, peso: 48, pesoMeta: 43, edad: 60, objetivo: 'grasa' });
  assert.ok(chica.k >= 1200);
  assert.ok(g({ pesoMeta: 55 }).semanas > 8 && g({ pesoMeta: 55 }).semanas < 40);
});
test('menores de edad y condición médica: sin recorte ni fecha', () => {
  [{ edad: 16 }, { medico: true }].forEach(o => { const m = P.metas(con(Object.assign({ pesoMeta: 52, objetivo: 'grasa' }, o))); assert.equal(m.semanas, null); assert.ok(Math.abs(m.k - m.gasto) <= 50); });
});
test('el peso sugerido nunca queda abajo del saludable y sigue a la figura', () => {
  assert.equal(P.pesoSugerido(con({ peso: 48, talla: 170, cuerpo: 1, meta: 0 })), P.pesoMinimo(170));
  assert.ok(P.pesoSugerido(con({ peso: 90, cuerpo: 4, meta: 2 })) < 90);
});
test('la proteína con sobrepeso no se dispara', () => { assert.ok(P.metas(con({ peso: 130, pesoMeta: 100, objetivo: 'grasa' })).p <= 150); });
test('cada ejercicio tiene la animación de su movimiento', () => {
  const esperada = { empuje: /press/, inclinado: /pressInclinado/, aperturas: /aperturas/, hombro: /pressHombro/, lateral: /laterales/, jalon: /jalon|dominada|pullover/, remo: /remo/, sentadilla: /sentadilla|prensa/,
    bisagra: /rumano|pesoMuerto/, gluteo: /hipThrust/, unilateral: /zancada/, cuadriceps: /extensionPierna/, femoral: /curlFemoral/, pantorrilla: /pantorrilla/, biceps: /curl/, triceps: /tricepsPolea|fondos/, core: /plancha|crunch|elevPiernas/ };
  const mal = P.CATALOGO.filter(e => esperada[e.tipo] && !e.sinAnim && !esperada[e.tipo].test(ANIM.familiaDe(e))).map(e => e.ejercicio + ' → ' + ANIM.familiaDe(e));
  assert.deepEqual(mal, []);
});

test('rutina sugerida de hoy: respeta tu tiempo, equipo, molestias y los músculos que eliges', () => {
  ['Push', 'Pull', 'Legs', 'Core', 'Full'].forEach(dia => ['musculo', 'grasa', 'fuerza', 'condicion'].forEach(objetivo => ['c', 'p', 'm'].forEach(equipo => [30, 60, 90].forEach(min => [0, 2].forEach(exp => {
    const p = { objetivo, nombre: 'A', edad: 26, sexo: 'h', talla: 176, peso: 80, cuerpo: 2, meta: 1, pesoMeta: 76, zonas: [], exp, dias: [1, 3, 5], min, equipo, molestias: ['rodilla'], medico: false, actividad: 0 };
    const r = P.sugerida(p, dia, []), e = r.ejercicios.map(x => P.CATALOGO.find(c => c.ejercicio === x.ejercicio));
    assert.ok(e.length >= 2, dia + equipo + min + exp); assert.equal(new Set(e).size, e.length);
    assert.ok(r.min <= min || e.length === 2, dia + ' ' + r.min);
    assert.ok(e.every(x => x.eq.includes(equipo) && !x.ev.includes('rodilla') && (exp || !x.niv) && (dia === 'Full' || P.diaDe(x) === dia)));
    const c = P.calentamiento(p, dia); assert.ok(c.length >= 2 && c.every(x => x.min > 0) && !c.some(x => x.id === 'sentadilla'));
  })))));
  const p = { objetivo: 'musculo', exp: 1, min: 60, equipo: 'c', molestias: [], zonas: [], dias: [1], edad: 30 };
  const b = P.sugerida(p, 'Pull', [['Bíceps'], ['Trapecio']]).ejercicios;
  assert.ok(b.length >= 3 && b.every(x => P.CATALOGO.find(c => c.ejercicio === x.ejercicio).zonas.some(q => q.w === 1 && ['Bíceps', 'Trapecio'].includes(q.z))));
});

test('v13.1: 250 ejercicios más, sin repetir y con todo lo que la app necesita', () => {
  const mas = P.CATALOGO.filter(e => e.mas), norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), zonas = new Set(Object.values(P.MUSCULOS).map(x => x[0]));
  assert.strictEqual(mas.length, 250);
  assert.strictEqual(new Set(P.CATALOGO.map(e => norm(e.ejercicio))).size, P.CATALOGO.length);
  mas.forEach(e => {
    assert.ok(e.ejercicio.length <= 50 && !/[!+"^|]/.test(e.ejercicio), e.ejercicio);
    assert.ok(e.zonas.length && e.zonas.every(z => zonas.has(z.z)), e.ejercicio);
    assert.ok(['Push', 'Pull', 'Legs', 'Core'].includes(P.diaDe(e)) && (e.sinPeso || e.step > 0), e.ejercicio);
  });
});
test('v13.1: los nuevos no se meten solos en la rutina semanal ni en la sugerida', () => {
  const mas = new Set(P.CATALOGO.filter(e => e.mas).map(e => e.ejercicio));
  for (const equipo of ['c', 'p', 'm']) for (const exp of [0, 1, 2]) {
    const p = { objetivo: 'musculo', edad: 30, sexo: 'h', talla: 175, peso: 80, cuerpo: 2, meta: 1, zonas: [], exp, dias: [1, 2, 3, 4], min: 60, equipo, molestias: ['hombro'], actividad: 1 };
    P.rutina(p).sesiones.forEach(s => s.ejercicios.forEach(x => assert.ok(!mas.has(x.ejercicio), x.ejercicio)));
    ['Push', 'Pull', 'Legs', 'Core', 'Full'].forEach(d => P.sugerida(p, d, []).ejercicios.forEach(x => assert.ok(!mas.has(x.ejercicio), x.ejercicio)));
  }
});
test('v13.1: ejercicio asistido (el peso ayuda) y uno del catálogo corregido', () => {
  const a = P.propio({ nombre: 'Fondos del gym', musculo: 'Tríceps', modalidad: 'Placas', ayuda: true });
  assert.ok(a.asistida && /asistencia/i.test(a.howTo));
  assert.ok(!P.propio({ nombre: 'X', musculo: 'Pecho', modalidad: 'Corporal', ayuda: true }).asistida);
  assert.deepStrictEqual(P.propio({ nombre: 'X', musculo: 'Pierna completa', modalidad: 'Discos' }).zonas.map(z => z.z), ['Cuádriceps', 'Glúteo', 'Isquiosurales']);
  const base = P.CATALOGO.find(e => e.ejercicio === 'Remo en máquina'), e = P.editado(base, { musculo: 'Espalda media', modalidad: 'Placas', ayuda: true, apoyo: [] });
  assert.ok(e.ejercicio === base.ejercicio && e.asistida && e.tipo === base.tipo && !e.propio);
});

/* ----- v13.2: tu objetivo manda ----- */
const HOY = '2026-12-27', haceDias = n => new Date(Date.parse(HOY + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
test('hacia dónde va tu peso sale del peso meta y del objetivo, igual que las calorías', () => {
  for (const objetivo of ['musculo', 'grasa', 'fuerza', 'condicion']) for (const dif of [-10, -1, 0, 1, 8]) for (const exp of [0, 1, 2]) {
    const p = con({ sexo: 'h', peso: 80, talla: 176, objetivo, pesoMeta: 80 + dif, exp }), m = P.metas(p), r = P.rumbo(p), id = objetivo + dif;
    if (r.id === 'bajar') assert.ok(m.k < m.gasto + 25, id); else if (r.id === 'subir') assert.ok(m.k > m.gasto - 25, id);
    assert.ok(r.ideal[0] < r.ideal[1], id);
  }
  assert.equal(P.rumbo(con({ edad: 16 })).id, 'cuidado'); assert.equal(P.rumbo(con({ medico: true })).ideal, null);
});
test('la tendencia ignora un día raro y pide suficientes pesajes', () => {
  const l = Array.from({ length: 21 }, (_, i) => ({ k: haceDias(20 - i), v: 80 - 0.4 * i / 7 }));
  assert.ok(Math.abs(P.tendencia(l).kg + 0.4) < 0.02);
  l[10] = { k: l[10].k, v: 82 }; assert.ok(Math.abs(P.tendencia(l).kg + 0.4) < 0.1);
  assert.equal(P.tendencia(l.slice(0, 5)), null); assert.equal(P.tendencia(l.slice(-8)), null);
});
test('las calorías cambian hacia donde pide tu objetivo, poco a poco y nunca abajo del piso', () => {
  const baja = con({ sexo: 'h', edad: 26, peso: 84, talla: 176, pesoMeta: 78 }), sube = con({ sexo: 'h', edad: 26, peso: 65, talla: 176, pesoMeta: 72 }), a = (perfil, o) => P.ajusteKcal(Object.assign({ perfil, peso: perfil.peso, k: P.metas(perfil).k, kcal: P.metas(perfil).k, dias: 10 }, o));
  const kb = P.metas(baja).k, ks = P.metas(sube).k;
  assert.ok(a(baja, { pct: 0 }).k < kb); assert.ok(a(baja, { pct: -1.4 }).k > kb); assert.equal(a(baja, { pct: -0.4 }).k, kb);
  assert.ok(a(sube, { pct: 0 }).k > ks, 'quieres subir y no subes: más'); assert.ok(a(sube, { pct: 0.8 }).k < ks); assert.equal(a(sube, { pct: 0.2 }).k, ks);
  assert.equal(a(baja, { pct: 0, bajaCintura: true }).k, kb, 'la cintura baja: igual');
  assert.ok(/anota/.test(a(baja, { pct: 0, dias: 2 }).txt) && a(baja, { pct: 0, dias: 2 }).k === kb);
  assert.ok(/acércate/.test(a(baja, { pct: 0, kcal: kb + 400 }).txt)); assert.ok(/llega a ella/.test(a(sube, { pct: 0, kcal: ks - 500 }).txt));
  assert.equal(a(con({ sexo: 'h', edad: 26, peso: 84, talla: 176, pesoMeta: 78, medico: true }), { pct: 1 }).txt, '');
  for (const pct of [-3, -1, -0.1, 0, 0.1, 0.5, 3]) for (const p of [baja, sube, con({ peso: 48, talla: 155, pesoMeta: 46, objetivo: 'grasa' })]) {
    let k = P.metas(p).k; for (let i = 0; i < 12; i++) { const n = a(p, { pct, k, kcal: k }).k; assert.ok(Math.abs(n - k) <= 150 || i === 0, pct + ' ' + (n - k)); k = n; }
    assert.ok(k >= (p.sexo === 'h' ? 1500 : 1200) && Math.abs(k - P.metas(p).k) <= 500, pct + ' ' + k);
  }
});
test('estancado: 3 sesiones sin pasar lo de antes; si bajas de peso, solo si pierdes fuerza', () => {
  const e = (n, l, inc) => ({ ejercicio: n, name: n, inc: inc === undefined ? 5 : inc, hist: l.map((e1, i) => ({ e1, k: haceDias((l.length - i) * 3) })) });
  const l = [e('Igual', [100, 104, 104, 103, 104]), e('Sube', [100, 101, 102, 104, 106]), e('Cae', [100, 110, 104, 103, 102]), e('Poco', [100, 100]), e('Sin peso', [9, 9, 9, 9, 9], 0)];
  assert.deepEqual(P.estancados(l, HOY).lista.map(x => x.ejercicio), ['Igual', 'Cae']); assert.equal(P.estancados(l, HOY).candidatos, 3);
  assert.deepEqual(P.estancados(l, HOY, true).lista.map(x => x.ejercicio), ['Cae']);
  assert.equal(P.estancados(l, '2027-02-10').candidatos, 0);
});
