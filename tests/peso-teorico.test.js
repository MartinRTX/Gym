// Peso para empezar en un ejercicio nuevo (v13.6): node --test tests/*.test.js   (datos ficticios)
const test = require('node:test'), assert = require('node:assert');
const T = require('../peso-teorico.js'), PLAN = require('../plan.js');
const ej = (ejercicio, modalidad, o) => Object.assign({ name: 'X: ' + ejercicio, ejercicio, modalidad, variante: '', howTo: '', inc: 5, mult: modalidad === 'Barra' || modalidad === 'Discos' ? 2 : 1, barra: modalidad === 'Barra' ? 45 : 0, sinPeso: false }, o || {});
const de = (e, e1, veces, dias) => ({ ej: e, e1, veces: veces || 5, dias: dias === undefined ? 5 : dias });
const BANCA = ej('Press de banca con barra', 'Barra'), LB = { min: 8, max: 12, unidad: 'lb' };

test('de barra a mancuernas: lo de una mancuerna, con margen hacia abajo', () => {
  const r = T.referencias(ej('Press de pecho con mancuernas', 'Mancuerna'), [de(BANCA, 200)])[0];
  assert.equal(r.nivel, 'alta');
  assert.ok(Math.abs(r.e1 - 200 * 41 / 97) < 0.01);
  assert.deepEqual(T.rango(r, Object.assign({ paso: 5, mult: 1, barra: 0 }, LB)), { lo: 50, hi: 60, barraSola: false });
});
test('lo de abajo deja llegar al tope de reps con 2 de sobra, y lo de arriba al mínimo', () => {
  const r = T.referencias(ej('Press de pecho con mancuernas', 'Mancuerna'), [de(BANCA, 200)])[0], g = T.rango(r, Object.assign({ paso: 5, mult: 1, barra: 0 }, LB));
  assert.ok(g.lo * (1 + 14 / 30) <= r.e1); assert.ok(g.hi * (1 + 10 / 30) <= r.e1);
});
test('barra: se anota por lado y sin la barra; si no alcanza, la barra sola', () => {
  const n = ej('Press militar con barra', 'Barra'), M = ej('Press de hombro con mancuernas', 'Mancuerna');
  const g = T.rango(T.referencias(n, [de(M, 60)])[0], Object.assign({ paso: 2.5, mult: 2, barra: 45 }, LB));
  assert.ok(g.lo >= 15 && g.hi <= 25, JSON.stringify(g));
  assert.equal(T.rango(T.referencias(n, [de(M, 25)])[0], Object.assign({ paso: 2.5, mult: 2, barra: 45 }, LB)).barraSola, true);
});
test('kg y libras dan lo mismo, cada uno en su salto', () => {
  const r = T.referencias(ej('Press de pecho en máquina', 'Placas'), [de(BANCA, 200)])[0];
  const lb = T.rango(r, Object.assign({ paso: 10, mult: 1, barra: 0 }, LB)), kg = T.rango(r, { min: 8, max: 12, unidad: 'kg', paso: 5, mult: 1, barra: 0 });
  assert.ok(Math.abs(kg.lo * 2.2046 - lb.lo) <= 12, JSON.stringify([lb, kg])); assert.equal(kg.lo % 5, 0);
});
test('primero el mismo movimiento con peso libre; luego máquina; al final, uno parecido', () => {
  const n = ej('Press de hombro con mancuernas', 'Mancuerna'), maq = ej('Press de hombro en máquina', 'Placas'), bar = ej('Press militar con barra', 'Barra');
  assert.deepEqual(T.referencias(n, [de(BANCA, 200, 20), de(maq, 150, 9), de(bar, 120, 1)]).map(r => r.nivel), ['alta', 'media', 'baja']);
});
test('press inclinado con barra: antes tu press de banca que una máquina inclinada', () => {
  const l = T.referencias(ej('Press inclinado con barra', 'Barra'), [de(ej('Press inclinado en máquina', 'Placas'), 100, 8), de(BANCA, 200, 3)]);
  assert.deepEqual(l.map(r => r.nivel), ['cerca', 'media']);
});
test('«máquina o mancuernas»: se nota con cuál lo haces por cuánto cargas', () => {
  const dudoso = ej('Press militar (máquina o mancuernas)', 'Mancuerna'), n = ej('Press militar con barra', 'Barra');
  const conMaq = T.referencias(n, [de(dudoso, 150), de(BANCA, 195)]).find(r => r.ej === dudoso), conManc = T.referencias(n, [de(dudoso, 62), de(BANCA, 195)]).find(r => r.ej === dudoso);
  assert.equal(conMaq.eq, 'P'); assert.equal(conManc.eq, 'M');
  assert.ok(Math.abs(conMaq.e1 - conManc.e1) < 20, 'los dos dan casi la misma barra');
});
test('hace meses que no lo haces: va con menos y cede el lugar a uno reciente', () => {
  const n = ej('Press de pecho con mancuernas', 'Mancuerna'), otra = ej('Press de banca con agarre ancho', 'Barra');
  const l = T.referencias(n, [de(BANCA, 200, 9, 200), de(otra, 200, 2, 5)]);
  assert.equal(l[0].ej, otra); assert.ok(l[1].viejo && l[1].e1 < l[0].e1);
});
test('sin nada con qué comparar no inventa', () => {
  assert.deepEqual(T.referencias(ej('Aductores en máquina', 'Placas'), [de(BANCA, 200)]), []);
  assert.deepEqual(T.referencias(ej('Extensión de cuádriceps', 'Placas'), [de(BANCA, 200)]), []);
  assert.deepEqual(T.referencias(ej('Press de pecho con mancuernas', 'Mancuerna'), []), []);
  assert.equal(T.clasificar(ej('Dominadas asistidas', 'Placas', { inc: -5 })), null);
  assert.equal(T.clasificar(ej('Flexiones', 'Corporal', { sinPeso: true })), null);
  assert.equal(T.clasificar(ej('Inclinación lateral con mancuerna', 'Mancuerna')), null);
  assert.equal(T.clasificar(ej('Press declinado con barra', 'Barra', { howTo: 'Por lado, sin la barra', mult: 1, barra: 0 })), null, 'la hoja no lo cuenta doble');
});
test('uno que agregaste tú con otro nombre: cuenta por su tipo, con menos confianza', () => {
  const r = T.referencias(ej('La azul del fondo', 'Placas', { variante: 'Press de pecho' }), [de(BANCA, 200)])[0];
  assert.equal(r.nivel, 'baja');
});
test('todo el catálogo: ninguno truena y todos los rangos se pueden cargar', () => {
  const hechos = [['empuje', 'Press de banca con barra', 200], ['hombro', 'Press de hombro en máquina', 150], ['x', 'Remo con barra', 180], ['x', 'Sentadilla con barra', 260], ['x', 'Peso muerto rumano con barra', 240]].map(x => de(ej(x[1], /máquina/.test(x[1]) ? 'Placas' : 'Barra'), x[2]));
  let con = 0;
  PLAN.CATALOGO.forEach(e => T.referencias(Object.assign({ name: e.ejercicio, inc: e.asistida ? -5 : 5 }, e), hechos).forEach(r => {
    const g = T.rango(r, { min: 8, max: 12, unidad: 'kg', paso: e.step, mult: e.mult, barra: e.barra }); con++;
    assert.ok(g.lo >= 0 && g.hi > g.lo && Number.isFinite(g.hi) && (g.lo > 0 || g.barraSola), e.ejercicio + JSON.stringify(g));
  }));
  assert.ok(con > 150, 'con: ' + con);
});
