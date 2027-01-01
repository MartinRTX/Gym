// Pruebas de animaciones.js (familias, tempo, cinemática y poses): node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const A = require('../animaciones.js');
const DATOS = require('./e2e/datos-prueba.json');

test('Cada ejercicio de tus datos tiene su animación (por nombre, familia o músculo)', () => {
  DATOS.exercises.forEach(e => assert.ok(A.FAMILIAS[A.familiaDe(e)], e.ejercicio));
});

test('Familias esperadas para nombres típicos', () => {
  const casos = {
    'Press de banca plano con barra': 'pressPlano', 'Press inclinado en Smith': 'pressInclinado', 'Press militar con barra, de pie': 'pressHombro',
    'Elevaciones laterales en polea': 'laterales', 'Cruces en polea de abajo hacia arriba': 'aperturas', 'Aperturas en máquina o poleas': 'aperturas',
    'Fondos asistidos': 'fondos', 'Extensión de tríceps en polea': 'tricepsPolea', 'Jalón al pecho, agarre neutro': 'jalon', 'Dominadas supinas': 'dominada',
    'Remo en máquina': 'remoSentado', 'Remo con pecho apoyado en banco inclinado': 'remoInclinado', 'Remo invertido': 'remoInvertido', 'Pullover en polea': 'pullover',
    'Curl martillo': 'curl', 'Curl de muñeca': 'antebrazo', 'Paseo del granjero': 'granjero', 'Prensa': 'prensa', 'Sentadilla en Smith': 'sentadilla',
    'Peso muerto rumano con barra fija': 'rumano', 'Peso muerto sumo': 'pesoMuerto', 'Hip thrust en máquina': 'hipThrust', 'Puente de glúteo': 'hipThrust',
    'Curl femoral acostado': 'curlFemoral', 'Extensión de cuádriceps': 'extensionPierna', 'Zancada inversa': 'zancada', 'Elevación de pantorrilla de pie': 'pantorrilla',
    'Aductores en máquina': 'aductores', 'Crunch inverso': 'crunch', 'Elevaciones de rodillas en silla romana': 'elevPiernas', 'Leñador en polea': 'giros',
    'Giros rusos': 'giros', 'Plancha': 'plancha', 'Hollow hold': 'plancha'
  };
  Object.keys(casos).forEach(n => assert.strictEqual(A.familiaDe({ ejercicio: n }), casos[n], n));
  // Sin coincidencia por nombre: por su familia del Catálogo y, al final, por su músculo
  assert.strictEqual(A.familiaDe({ ejercicio: 'Máquina rara', variante: 'Remo' }), 'remoSentado');
  assert.strictEqual(A.familiaDe({ ejercicio: 'Máquina rara', musculo: 'Pantorrilla' }), 'pantorrilla');
});

test('Vista de frente para laterales, aperturas, giros y aductores', () => {
  ['laterales', 'aperturas', 'giros', 'aductores'].forEach(f => assert.strictEqual(A.FAMILIAS[f].vista, 'frente', f));
  assert.ok(A.pose({ ejercicio: 'Elevaciones laterales' }, 1).frente);
});

test('Ninguna familia da posiciones inválidas en todo su recorrido', () => {
  Object.keys(A.FAMILIAS).forEach(f => {
    const ex = { ejercicio: A.FAMILIAS[f].nombre, modalidad: 'Mancuerna' };
    for (let i = 0; i <= 20; i++) {
      const p = A.FAMILIAS[f].pose(i / 20, ex, i);
      assert.ok(!/null|NaN|Infinity/.test(JSON.stringify(p)), f + ' en t=' + i / 20);
    }
  });
});

test('Tempo del Catálogo: "3-1-1-0" = baja 3 s, pausa abajo 1 s, sube 1 s, pausa arriba 0 s', () => {
  assert.deepStrictEqual(A.tempoDe('3-1-1-0'), { concentrica: 1000, pico: 150, excentrica: 3000, base: 1000 });
  assert.deepStrictEqual(A.tempoDe('2-0-x-1'), { concentrica: 800, pico: 1000, excentrica: 2000, base: 150 });
  assert.deepStrictEqual(A.tempoDe(''), A.TEMPO_BASE, 'sin tempo: el de hipertrofia');
  assert.deepStrictEqual(A.tempoDe('rápido'), A.TEMPO_BASE);
  assert.strictEqual(A.tempoTexto(''), 'Sube 0.8 s · aprieta 0.35 s · baja 1.5 s');
});

test('Fases: sube rápido, aprieta en t=1, baja lento, estira en t=0, y cuenta repeticiones', () => {
  const T = A.TEMPO_BASE, c = T.concentrica + T.pico + T.excentrica + T.base;
  assert.strictEqual(A.fase(0).nombre, 'concentrica');
  assert.ok(A.fase(T.concentrica * 0.5).t > 0.8, 'la mitad del tiempo ya lleva más del 80 % del recorrido');
  assert.deepStrictEqual([A.fase(T.concentrica + 10).nombre, A.fase(T.concentrica + 10).t], ['pico', 1]);
  assert.strictEqual(A.fase(T.concentrica + T.pico + 10).nombre, 'excentrica');
  assert.deepStrictEqual([A.fase(c - 10).nombre, A.fase(c - 10).t], ['base', 0]);
  assert.strictEqual(A.fase(c * 3 + 5).rep, 3);
});

test('Cinemática inversa: la mano llega a donde debe y el codo se dobla hacia abajo', () => {
  const h = { x: 100, y: 100 }, r = A.ik(h, { x: 130, y: 70 }, 30, 28, 'abajo');
  assert.ok(Math.hypot(r.fin.x - 130, r.fin.y - 70) < 0.5, 'la mano llega');
  assert.ok(Math.abs(Math.hypot(r.medio.x - 100, r.medio.y - 100) - 30) < 0.01, 'el brazo mide lo mismo');
  assert.ok(r.medio.y > A.ik(h, { x: 130, y: 70 }, 30, 28, 'arriba').medio.y, 'abajo de verdad');
});

test('De pie: los pies no se mueven del piso en toda la sentadilla', () => {
  const ex = { ejercicio: 'Sentadilla con barra' };
  const ys = [0, 0.25, 0.5, 0.75, 1].map(t => A.pose(ex, t).tobillo.y);
  assert.ok(ys.every(y => y === ys[0]), JSON.stringify(ys));
  // y la barra baja casi recta sobre medio pie
  const xs = [0, 0.5, 1].map(t => A.pose(ex, t).barra.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 2, JSON.stringify(xs));
});

test('Jalón: la mano baja en línea recta', () => {
  const ex = { ejercicio: 'Jalón al pecho' };
  const xs = [0, 0.3, 0.6, 1].map(t => A.pose(ex, t).mano.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 1, JSON.stringify(xs));
});

test('fondos: el cuerpo cuelga (nada toca el piso) y el codo llega a ~90° abajo y casi estirado arriba', () => {
  const ex = { ejercicio: 'Fondos asistidos', modalidad: 'Placas' }, codo = j => {
    const a = { x: j.hombro.x - j.codo.x, y: j.hombro.y - j.codo.y }, b = { x: j.mano.x - j.codo.x, y: j.mano.y - j.codo.y };
    return Math.acos((a.x * b.x + a.y * b.y) / Math.hypot(a.x, a.y) / Math.hypot(b.x, b.y)) * 180 / Math.PI;
  };
  for (let t = 0; t <= 1; t += 0.25) { const j = ANIM.pose(ex, t); assert.ok(Math.max(j.rodilla.y, j.tobillo.y) < 230, 'piernas en el aire en t=' + t); }
  const abajo = codo(ANIM.pose(ex, 0)), arriba = codo(ANIM.pose(ex, 1));
  assert.ok(abajo > 60 && abajo < 100, 'abajo ~90°: ' + abajo);
  assert.ok(arriba > 150, 'arriba casi estirado: ' + arriba);
  assert.ok(ANIM.pose(ex, 0).codo.x < ANIM.pose(ex, 0).hombro.x, 'el codo va hacia atrás');
});
test('búlgara con el pie de atrás en el banco; crunch en máquina sentado', () => {
  const b = ANIM.pose({ ejercicio: 'Sentadilla búlgara', modalidad: 'Mancuerna' }, 0.5);
  assert.ok(Math.abs(b.tobillo2.y - 190) < 2, 'pie de atrás arriba del banco');
  const c0 = ANIM.pose({ ejercicio: 'Crunch en máquina', modalidad: 'Placas' }, 0), c1 = ANIM.pose({ ejercicio: 'Crunch en máquina', modalidad: 'Placas' }, 1);
  assert.deepStrictEqual(c0.cadera, c1.cadera, 'sentado: la cadera no se mueve');
  assert.ok(c1.hombro.x > c0.hombro.x + 25, 'el torso se enrolla hacia adelante');
});

// v10.7: animaciones mejoradas
test('Subida con arranque suave: no salta al empezar, pero a media subida ya va arriba del 80 %', () => {
  const T = A.TEMPO_BASE;
  assert.ok(A.fase(T.concentrica * 0.04).t < 0.03, 'al arrancar casi no se ha movido: ' + A.fase(T.concentrica * 0.04).t);
  assert.ok(A.fase(T.concentrica * 0.5).t > 0.8);
  assert.ok(A.fase(T.concentrica * 0.97).t > 0.99, 'llega frenando, sin brincar al apretar');
});

test('Sentadilla goblet (o con mancuerna): la pesa al pecho, adelante del hombro y sin barra en la espalda', () => {
  [{ ejercicio: 'Sentadilla goblet' }, { ejercicio: 'Sentadilla', modalidad: 'Mancuerna' }].forEach(ex => {
    for (let t = 0; t <= 1; t += 0.25) {
      const j = A.pose(ex, t);
      assert.ok(j.barra.x > j.hombro.x + 4 && j.barra.y > j.hombro.y, ex.ejercicio + ' en t=' + t + ': ' + JSON.stringify([j.barra, j.hombro]));
      assert.ok(Math.hypot(j.mano.x - j.barra.x, j.mano.y - j.barra.y) < 1, 'las manos sostienen la pesa');
    }
  });
  const barra = A.pose({ ejercicio: 'Sentadilla con barra', modalidad: 'Barra' }, 1);
  assert.ok(barra.barra.x < barra.hombro.x, 'con barra sigue en la espalda');
});

test('Curl femoral sentado: sentado (cadera fija, muslo horizontal) y el talón va de adelante a debajo del asiento', () => {
  const ex = { ejercicio: 'Curl femoral sentado', modalidad: 'Placas' }, a = A.pose(ex, 0), b = A.pose(ex, 1);
  assert.deepStrictEqual(a.cadera, b.cadera);
  assert.ok(Math.abs(a.rodilla.y - a.cadera.y) < 6, 'muslo horizontal');
  assert.ok(a.tobillo.x > a.rodilla.x + 30 && b.tobillo.x < b.rodilla.x && b.tobillo.y > b.rodilla.y + 20, JSON.stringify([a.tobillo, b.tobillo]));
  assert.ok(A.pose({ ejercicio: 'Curl femoral acostado', modalidad: 'Placas' }, 0).torso === 180, 'acostado sigue igual');
});

test('Paseo del granjero: camina (las piernas se cruzan) y siempre hay un pie en el piso', () => {
  const ex = { ejercicio: 'Paseo del granjero', modalidad: 'Mancuerna' };
  let adelante = 0, atras = 0;
  for (let i = 0; i < 20; i++) {
    const j = A.pose(ex, i / 20), piso = Math.max(j.tobillo.y, j.tobillo2.y);
    assert.ok(Math.abs(piso - 241) < 0.01, 'un pie pisa en t=' + i / 20 + ': ' + piso);
    if (j.tobillo.x > j.tobillo2.x + 10) adelante++; if (j.tobillo.x < j.tobillo2.x - 10) atras++;
  }
  assert.ok(adelante > 3 && atras > 3, 'cada pierna pasa adelante: ' + [adelante, atras]);
});

test('Aperturas en máquina: los codos se juntan frente al pecho', () => {
  const ex = { ejercicio: 'Aperturas en máquina', modalidad: 'Placas' }, a = A.pose(ex, 0), b = A.pose(ex, 1);
  assert.ok(a.codo[1].x - a.codo[0].x > 100, 'abiertos: ' + (a.codo[1].x - a.codo[0].x));
  assert.ok(b.codo[1].x - b.codo[0].x < 20, 'juntos: ' + (b.codo[1].x - b.codo[0].x));
  assert.ok(b.mano.every(m => m.y < b.hom[0].y), 'las manos arriba, en los cojines');
});

test('Remo en máquina de placas: torso casi quieto contra el cojín; con polea se sigue inclinando', () => {
  const m0 = A.pose({ ejercicio: 'Remo en máquina', modalidad: 'Placas' }, 0), m1 = A.pose({ ejercicio: 'Remo en máquina', modalidad: 'Placas' }, 1);
  assert.ok(Math.abs(m0.torso - m1.torso) <= 8 && m1.mano.x < m0.mano.x - 30);
  const p0 = A.pose({ ejercicio: 'Remo sentado en polea', modalidad: 'Polea' }, 0);
  assert.ok(p0.torso > -80, 'con polea se estira hacia adelante');
});

test('Movimientos descritos por la IA: se revisan antes de dibujarse', () => {
  const buena = { vista: 'lado', ini: { torso: 0, cadera: 0, rodilla: 0, hombro: 0, codo: 0 }, fin: { torso: 0, cadera: 0, rodilla: 0, hombro: 90, codo: 0 }, fijo: 'pies', sube: 'Sube', baja: 'Baja' };
  const m = A.limpiarMovimiento(buena); assert.ok(m && m.vista === 'lado');
  assert.deepStrictEqual(A.limpiarMovimiento(m), m);   // revisar dos veces da lo mismo
  assert.deepStrictEqual(A.limpiarMovimiento({ familia: 'curl' }), { familia: 'curl' });
  [null, 5, 'x', [], {}, { familia: 'constructor' }, { familia: 'nada' }, { vista: 'lado' }, { vista: 'lado', ini: {}, fin: {} }].forEach(x => assert.strictEqual(A.limpiarMovimiento(x), null, JSON.stringify(x)));
  const loca = A.limpiarMovimiento(Object.assign({}, buena, { fin: Object.assign({}, buena.fin, { hombro: 9999, codo: -500 }), apoyo: 'cohete', sube: 'x'.repeat(200) }));
  assert.ok(loca.fin.hombro <= 200 && loca.fin.codo >= -20 && loca.sube.length <= 48);
});
