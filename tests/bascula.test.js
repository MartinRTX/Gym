// Peso de la báscula (bascula.js): solo de la app Femmto, uno por día en hora de Hermosillo. node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
// bascula.js son globales del navegador: se corre en un contexto aparte y se toman de ahí
const B = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'bascula.js'), 'utf8') + ';({ pesosDeBascula, horaHermosillo, BASCULA_APP })');
// (lo que regresa viene de otro contexto: se copia para compararlo)
const J = x => JSON.parse(JSON.stringify(x));
const F = 'com.femmto.app', G = 'com.garmin.android.apps.connectmobile';
// Hora de Hermosillo (UTC−7) → instante
const hmo = (dia, hora) => new Date(dia + 'T' + hora + ':00-07:00').toISOString();

test('Solo cuenta el peso de Femmto: el de Garmin Connect u otra app se ignora', () => {
  const r = B.pesosDeBascula([{ ts: hmo('2026-12-03', '06:10'), kg: 80, fuente: G }, { ts: hmo('2026-12-03', '06:40'), kg: 73.912, fuente: F }]);
  assert.deepStrictEqual(J(r), [{ k: '2026-12-03', kg: 73.91, hora: '06:40' }]);
  assert.deepStrictEqual(J(B.pesosDeBascula([{ ts: hmo('2026-12-03', '06:10'), kg: 80, fuente: G }])), [], 'sin Femmto: nada');
});

test('Por día: el primero antes de las 10 am; si no hubo, el primero del día', () => {
  const r = B.pesosDeBascula([
    { ts: hmo('2026-12-02', '07:30'), kg: 74.2, fuente: F }, { ts: hmo('2026-12-02', '06:55'), kg: 74.05, fuente: F }, { ts: hmo('2026-12-02', '21:00'), kg: 75.3, fuente: F },
    { ts: hmo('2026-12-01', '18:20'), kg: 75.01, fuente: F }, { ts: hmo('2026-12-01', '12:05'), kg: 74.6, fuente: F }
  ]);
  assert.deepStrictEqual(J(r), [{ k: '2026-12-01', kg: 74.6, hora: '12:05' }, { k: '2026-12-02', kg: 74.05, hora: '06:55' }]);
});

test('El día es el de Hermosillo, no el de UTC: 11 pm del 2 sigue siendo el 2 (en UTC ya es el 3)', () => {
  const r = B.pesosDeBascula([{ ts: '2026-12-03T06:00:00Z', kg: 74, fuente: F }]);
  assert.deepStrictEqual(J(r), [{ k: '2026-12-02', kg: 74, hora: '23:00' }]);
  assert.strictEqual(B.horaHermosillo('2026-12-03T16:59:00Z').h < 10, true, '9:59 am en Hermosillo');
  assert.strictEqual(B.horaHermosillo('2026-12-03T17:00:00Z').h < 10, false, '10:00 am ya no es "antes de las 10"');
});

test('Pesos raros (vacíos, fuera de rango, sin fecha) no cuentan; otra app si la eliges', () => {
  assert.deepStrictEqual(J(B.pesosDeBascula([{ ts: 'x', kg: 74, fuente: F }, { ts: hmo('2026-12-03', '06:00'), kg: 0, fuente: F }, { ts: hmo('2026-12-03', '06:00'), kg: 900, fuente: F }, null])), []);
  assert.deepStrictEqual(J(B.pesosDeBascula([{ ts: hmo('2026-12-03', '06:00'), kg: 74, fuente: 'com.otra.bascula' }], 'com.otra.bascula')), [{ k: '2026-12-03', kg: 74, hora: '06:00' }]);
});
