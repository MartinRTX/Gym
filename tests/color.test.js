// Color de énfasis (tema.js y color.js): del color que elijas, los textos y botones se leen en los dos temas. node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..'), st = {};
const ctx = vm.createContext({ window: {}, localStorage: { getItem: () => null }, document: { getElementById: () => null, documentElement: { dataset: {}, style: { setProperty: (k, v) => { st[k] = v; }, removeProperty: k => { delete st[k]; } } } } });
['tema.js', 'color.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(raiz, f), 'utf8'), ctx));
const C = vm.runInContext('({ coloresDe, colorRgb, colorHex, colorContraste, hsvDeRgb, rgbDeHsv, esColor, aplicarColor })', ctx);
const con = (a, b) => C.colorContraste(C.colorRgb(a), C.colorRgb(b));
const FONDOS = { claro: ['#F5F5F6', '#FFFFFF', '#EFEFF1'], oscuro: ['#0F0F11', '#18181B', '#222226'] };

test('Con cualquier color: el texto se lee (4.5:1) y el relleno se distingue de la tarjeta, en claro y oscuro', () => {
  for (const tema of ['claro', 'oscuro']) for (let h = 0; h < 360; h += 15) for (const s of [0, 0.35, 0.7, 1]) for (const v of [0, 0.25, 0.5, 0.75, 1]) {
    const hex = C.colorHex(C.rgbDeHsv({ h, s, v })), x = C.coloresDe(hex, tema), q = tema + ' ' + hex;
    FONDOS[tema].concat(x['--pri-weak']).forEach(f => assert.ok(con(x['--pri-t'], f) >= 4.5, q + ': texto sobre ' + f));
    assert.ok(con(x['--on-pri'], x['--pri']) >= 4.5, q + ': texto del botón');
    assert.ok(con(x['--pri'], FONDOS[tema][1]) >= 1.6, q + ': relleno');
  }
});
test('Un color que ya se ve se usa tal cual; blanco en claro y negro en oscuro se ajustan', () => {
  assert.strictEqual(C.coloresDe('#E0245E', 'claro')['--pri'], '#E0245E');
  assert.strictEqual(C.coloresDe('#E0245E', 'oscuro')['--pri'], '#E0245E');
  assert.notStrictEqual(C.coloresDe('#FFFFFF', 'claro')['--pri'], '#FFFFFF');
  assert.notStrictEqual(C.coloresDe('#000000', 'oscuro')['--pri'], '#000000');
});
test('Ida y vuelta entre código y tono, acentuación y brillo', () => {
  for (const h of ['#00AFF2', '#000000', '#FFFFFF', '#E0245E', '#7A5C00', '#0000FF', '#FF00FF', '#123456']) assert.strictEqual(C.colorHex(C.rgbDeHsv(C.hsvDeRgb(C.colorRgb(h)))), h);
  assert.ok(C.esColor('#abcdef') && !C.esColor('#abc') && !C.esColor('red;}') && !C.esColor(null));
});
test('El azul de siempre no deja variables puestas (manda index.html)', () => {
  C.aplicarColor('#E0245E'); assert.strictEqual(st['--pri'], '#E0245E');
  C.aplicarColor('#00aff2'); assert.deepStrictEqual(Object.keys(st), []);
});
