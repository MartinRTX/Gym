// Tu plan sin hoja de Google: todo vive en este celular (gym_local) y contesta lo mismo que contestaría el script.
// apiPost (app.js) manda aquí lo que va con la clave 'local'; el resto de la app no nota la diferencia.
// (Parte de la app: se carga después de figuras.js; ver el orden en index.html)

const enLocal = () => KEY === 'local';
/** @returns {any} */
function leerLocal() {
  return Object.assign({ perfil: null, inicio: '', series: [], pesos: {}, cinturas: {}, prot: {}, trotes: [], cfg: {}, pasos: {}, ajustes: {}, bloques: {}, propios: [], editados: {}, cambios: {}, sesiones: {}, maquinas: [] }, LS.get('gym_local', null) || {});
}
function guardarLocal(b) { if (!LS.set('gym_local', b)) throw new Error('Sin espacio en el celular'); }

const TIPO_NOM = { empuje: 'Press de pecho', inclinado: 'Press inclinado', aperturas: 'Aperturas', hombro: 'Press de hombro', lateral: 'Elevaciones laterales', posterior: 'Hombro posterior',
  jalon: 'Jalón o dominada', remo: 'Remo', sentadilla: 'Sentadilla o prensa', bisagra: 'Peso muerto rumano', gluteo: 'Hip thrust', unilateral: 'Zancada', cuadriceps: 'Extensión de cuádriceps',
  femoral: 'Curl femoral', pantorrilla: 'Pantorrilla', biceps: 'Curl de bíceps', triceps: 'Extensión de tríceps', core: 'Abdomen',
  trapecio: 'Encogimientos', antebrazo: 'Antebrazo', aductor: 'Aductores', abductor: 'Abductores', oblicuo: 'Oblicuos', lumbar: 'Espalda baja' };

// Lo que cambia con cada acción de la cola (las mismas que entiende el script)
const ACCION_LOCAL = {
  saveExercise: (b, a) => { b.series = b.series.filter(x => x.uid !== a.uid).concat([{ uid: a.uid, name: a.name, day: a.day, ts: a.ts, unit: a.unit, sets: a.sets, rpe: a.rpe, notas: a.notas, maq: a.maq || '' }]); },
  undoById: (b, id) => { b.series = b.series.filter(x => x.uid !== id); },
  savePeso: (b, v, dia) => { b.pesos[dia] = Number(v); },
  saveCintura: (b, v, dia) => { b.cinturas[dia] = Number(v); },
  borrarPeso: (b, dia) => { delete b.pesos[dia]; },
  borrarCintura: (b, dia) => { delete b.cinturas[dia]; },
  saveSesion: (b, dia, x) => { b.sesiones[dia] = x; },   // cuánto duró el entrenamiento de ese día
  borrarSesion: (b, dia) => { delete b.sesiones[dia]; },
  saveProteina: (b, g, detalle, dia) => { b.prot[dia] = { g: g, detalle: detalle }; },
  saveTrote: (b, t) => { b.trotes = b.trotes.filter(x => x.uid !== t.uid).concat([t]); },
  undoTrote: (b, id) => { b.trotes = b.trotes.filter(x => x.uid !== id); },
  saveConfig: (b, c) => { Object.assign(b.cfg, c); },
  savePaso: (b, name, p) => { b.pasos[name] = p; },
  saveMaquinas: (b, l) => { b.maquinas = l; },
  saveMaquinaDe: (b, id, m) => { b.series.forEach(x => { if (x.uid === id) x.maq = m; }); },
  saveAjuste: (b, name, v) => { b.ajustes[name] = v; },
  // Cambio para siempre en tu plan: ese ejercicio ya no sale (a = '') o sale otro en su lugar
  cambioPlan: (b, de, a) => { const antes = Object.keys(b.cambios).filter(k => b.cambios[k] === de); (antes.length ? antes : [de]).forEach(k => { if (k === a) delete b.cambios[k]; else b.cambios[k] = a; }); },
  cambiarVariante: (b, de, a, bDe, bA) => { b.bloques[de] = bDe; b.bloques[a] = bA; }
};
async function apiLocal(accion, args) {
  if (accion === 'data') return datosLocales();
  if (accion === 'nuevoEjercicio') return nuevoLocal(args[0]);
  if (accionIA(accion)) return iaLocal(accion, args);   // la IA con tu clave (ia.js)
  if (accion !== 'batch') return [];
  const b = leerLocal();
  args[0].forEach(op => { if (ACCION_LOCAL[op.action]) ACCION_LOCAL[op.action].apply(null, [b].concat(op.args)); });
  guardarLocal(b);
  return args[0].map(op => ({ id: op.id, ok: true }));
}

// El catálogo de la app más los ejercicios que agregaste (los que quitaste siguen para leer lo que ya hiciste con ellos)
// Los del catálogo salen con lo que les hayas corregido (Editar ejercicio)
// (si ya habías agregado a mano uno que ahora viene en el catálogo, manda el tuyo)
const catalogoLocal = b => PLAN.CATALOGO.filter(e => !e.mas || !b.propios.some(o => !o.quitado && igualNombre(o.nombre, e.ejercicio))).map(e => b.editados[e.ejercicio] ? PLAN.editado(e, b.editados[e.ejercicio]) : e).concat(b.propios.map(o => Object.assign(PLAN.propio(o), { quitado: !!o.quitado })));
const igualNombre = (a, b) => sinAcento(a).replace(/\s+/g, ' ').trim() === sinAcento(b).replace(/\s+/g, ' ').trim();
function nuevoLocal(o) {
  const b = leerLocal(), ya = catalogoLocal(b).find(e => !e.quitado && igualNombre(e.ejercicio, o.nombre));
  if (ya) return { ya: true, ejercicio: ya.ejercicio, grupo: PLAN.diaDe(ya) };
  b.propios = b.propios.filter(x => !igualNombre(x.nombre, o.nombre)).concat([o]); guardarLocal(b);
  return { ya: false, ejercicio: o.nombre, grupo: PLAN.diaDe(PLAN.propio(o)) };
}
// Los ejercicios de una lista con tus cambios de siempre puestos (sin repetir; si te quedarías sin nada, se queda como estaba)
function conCambios(nombres, cambios) {
  const l = [...new Set(nombres.map(n => cambios && cambios[n] !== undefined ? cambios[n] : n).filter(Boolean))];
  return l.length ? l : nombres;
}

const lunesLocal = k => sumarDias(k, -((new Date(k + 'T12:00:00').getDay() + 6) % 7));
const promedioDe = l => l.length ? Math.round(l.reduce((a, x) => a + x, 0) / l.length * 100) / 100 : null;
const porDia = (x, y) => x.day < y.day ? -1 : x.day > y.day ? 1 : x.ts - y.ts;
const ejercicioDe = name => name.slice(name.indexOf(': ') + 2);
const ultimoPesoLocal = b => { const k = Object.keys(b.pesos).sort().pop(); return k ? b.pesos[k] : b.perfil ? b.perfil.peso : null; };

// Un ejercicio de tu rutina con la forma que espera la app y su historial (suma aunque lo hagas en dos sesiones distintas)
function ejercicioLocal(b, grupo, e, dosis, enPlan) {
  const name = grupo + ': ' + e.ejercicio, mias = b.series.filter(x => ejercicioDe(x.name) === e.ejercicio).sort(porDia);
  const deHoy = mias.filter(x => x.day === hoy() && x.name === name).pop(), antes = mias.filter(x => x.day !== hoy()), ult = antes[antes.length - 1];
  // El salto que fijaste vale en la unidad en que lo fijaste
  const unit = b.unidad || (ult ? ult.unit : 'kg'), fijo = b.pasos[name] && (!ult || (ult.u0 || ult.unit) === unit) ? b.pasos[name] : 0;
  const paso = fijo || (unit === 'lb' ? (e.step <= 2.5 ? 2.5 : 10) : e.step), rango = dosis.min + '–' + dosis.max;
  /** @type {any} */
  const ex = { group: grupo, bloque: b.bloques[name] !== undefined ? b.bloques[name] : enPlan ? 'A' : '', name: name, ejercicio: e.ejercicio, howTo: e.howTo, min: dosis.min, max: dosis.max,
    step: paso, paso: paso, pasoFijo: !!fijo, pasoInferido: false, caida: null, zonas: e.zonas, asignado: '', inc: e.sinPeso ? 0 : e.asistida ? -paso : paso, unit: unit,
    sets: Array.from({ length: dosis.series }, () => ({ w: e.sinPeso ? 0 : '', r: dosis.min, t: 'T' })), rirUlt: null, prog: null, up: false,
    hint: e.seg ? 'Anota los segundos que aguantes' + (/^Plancha/.test(e.ejercicio) ? ' con el cuerpo recto.' : ' con buena postura.') : e.sinPeso ? 'Llega a donde puedas hacer 2 más con buena técnica.'
      : e.asistida ? 'Primera vez: pon la asistencia que te deje ' + rango + ' reps sintiendo que podías 2 o 3 más.'
      : 'Primera vez: empieza ligero y quédate con el peso que te deje ' + rango + ' reps sintiendo que podías 2 o 3 más.',
    anterior: ult ? ult.sets.map(s => ({ w: s.w, r: s.r, t: s.t, rpe: s.rpe || null })) : [], lastWhen: ult ? ddmm(ult.day) : '', sinPeso: !!e.sinPeso, musculo: e.musculo, sec: '', barra: e.barra || 0, mult: e.mult || 1,
    sugerido: null, done: !!deHoy, uid: deHoy ? deHoy.uid : '', hoySets: deHoy ? deHoy.sets : [], ajuste: b.ajustes[name] || '', patron: '', modalidad: e.modalidad, descanso: dosis.descanso, ev: e.ev, sinAnim: !!e.sinAnim, variante: e.mas ? '' : TIPO_NOM[e.tipo], tecnica: e.tecnica || '', propio: !!e.propio, editado: !!e.editado, hist: [], repsEn: {} };
  // Con varias máquinas (varias-maquinas.js): en cuál fue cada sesión
  if (b.maquinas.some(m => m.ej.includes(name))) ex.sesiones = mias.slice(-40).map(x => ({ u: x.uid, k: x.day, unit: x.unit, m: x.maq || '', notas: x.notas || '', s: x.sets.map(s => [s.w, s.r, s.t, s.rpe || null]) }));
  const corp = (ultimoPesoLocal(b) || 72) * 2.2046;
  if (!e.sinPeso) antes.forEach(x => {
    let e1 = 0;
    x.sets.filter(s => s.t !== 'C' && s.r > 0).forEach(s => {
      const L = e.asistida ? corp - s.w * (x.unit === 'kg' ? 2.2046 : 1) : cargaReal(ex, s.w, x.unit), k = String(Math.round(L * 2) / 2);
      e1 = Math.max(e1, L * (1 + s.r / 30)); ex.repsEn[k] = Math.max(ex.repsEn[k] || 0, s.r); ex.bestCarga = Math.max(ex.bestCarga || 0, L);
    });
    e1 = Math.round(e1 * 10) / 10;
    if (e1 > 0) { ex.hist.push({ d: ddmm(x.day), e1: e1, k: x.day }); ex.best = Math.max(ex.best || 0, e1); ex.ultE1 = e1; }
  });
  return ex;
}
// Récords de las últimas 3 semanas: cuando la fuerza estimada pasó a la mejor anterior
function recordsLocales(lista, series) {
  const r = [], vistos = {};
  lista.forEach(e => {
    if (vistos[e.ejercicio] || e.inc < 0) return;
    vistos[e.ejercicio] = true;
    let mejor = 0;
    e.hist.forEach(x => {
      if (mejor && x.e1 > mejor + 0.05 && difDias(x.k, hoy()) <= 21) {
        const s = series.filter(y => y.day === x.k && ejercicioDe(y.name) === e.ejercicio).pop(), t = s.sets.filter(q => q.t !== 'C').sort((c, d) => d.w - c.w || d.r - c.r)[0];
        r.push({ ej: e.ejercicio, k: x.k, w: t.w, r: t.r, unit: s.unit, pct: Math.round((x.e1 / mejor - 1) * 1000) / 10, tipo: 'fuerza' });
      }
      mejor = Math.max(mejor, x.e1);
    });
  });
  return r.sort((x, y) => x.k < y.k ? 1 : -1).slice(0, 5);
}
function trotesLocales(b, lunes) {
  const tr = b.trotes.map(t => { const k = claveDia(new Date(t.ts)); return Object.assign({}, t, { k: k, d: ddmm(k), min: Number(t.min) || 0 }); }).sort((x, y) => y.ts - x.ts);
  const suma = l => Math.round(l.reduce((a, t) => a + Number(t.km), 0) * 100) / 100, ult7 = tr.filter(t => difDias(t.k, hoy()) < 7);
  const ritmos = tr.filter(t => t.min > 0 && t.km >= 1).map(t => ({ ritmo: t.min / t.km, km: t.km, d: t.d })).sort((x, y) => x.ritmo - y.ritmo);
  return { km7: suma(ult7), ultimos: tr.slice(0, 10), ult7: ult7, mejorRitmo: ritmos[0] || null, masLarga: tr.slice().sort((x, y) => y.km - x.km)[0] || null,
    semanas: [7, 6, 5, 4, 3, 2, 1, 0].map(n => sumarDias(lunes, -7 * n)).map(l => ({ d: ddmm(l), km: suma(tr.filter(t => t.k >= l && t.k < sumarDias(l, 7))) })) };
}
// Todo lo que la app espera de la hoja (la forma de getData del script), armado con tu plan y lo que has anotado
function datosLocales() {
  const b = leerLocal(), U = unidadPref();
  // Todo lo anotado, en tu unidad (solo para enseñarlo y calcular: lo guardado no cambia)
  b.series = b.series.map(x => x.unit === U ? x : Object.assign({}, x, { u0: x.unit, unit: U, sets: setsEn(x.sets, x.unit, U) })); b.unidad = U;
  const p = b.perfil, h = hoy(), lunes = lunesLocal(h), m = PLAN.metas(p), lista = [], cat = catalogoLocal(b), enCat = n => cat.find(x => x.ejercicio === n);
  const sesiones = PLAN.rutina(p).sesiones.map(s => Object.assign({}, s, { ejercicios: conCambios(s.ejercicios.map(x => x.ejercicio), b.cambios).filter(enCat).map((n, i) => s.ejercicios.find(x => x.ejercicio === n) || Object.assign({ tipo: enCat(n).tipo, ejercicio: n }, PLAN.dosis(p, enCat(n), i, false))) }));
  // Todo el catálogo, en sus días (Push, Pull, Legs y Core); los de tu plan traen las series y repeticiones del plan
  const delPlan = {}; sesiones.forEach(s => s.ejercicios.forEach(x => { if (!delPlan[x.ejercicio]) delPlan[x.ejercicio] = x; }));
  const nombreDe = e => { const c = enCat(e); return (c ? PLAN.diaDe(c) : 'Push') + ': ' + e; };
  cat.filter(e => !e.quitado).forEach(e => lista.push(ejercicioLocal(b, PLAN.diaDe(e), e, delPlan[e.ejercicio] || PLAN.dosis(p, e, 2, false), !!delPlan[e.ejercicio])));
  const grupos = ['Push', 'Pull', 'Legs', 'Core'], grupoDe = x => nombreDe(ejercicioDe(x.name)).split(': ')[0], series = b.series.slice().sort(porDia);
  const ultG = series[series.length - 1], diasGym = [...new Set(series.map(x => x.day))];
  // Lo que toca hoy en tu plan (o lo siguiente, si hoy descansas) y lo que hiciste otros días, para repetirlo
  const semana = PLAN.rutina(p).semana, hoyD = new Date(h + 'T12:00:00').getDay(), toca = semana.find(x => x.dia === hoyD), sigue = toca || semana.slice().sort((x, y) => (x.dia - hoyD + 7) % 7 - (y.dia - hoyD + 7) % 7)[0];
  const rutinas = sesiones.map(s => ({ nombre: s.nombre, ej: s.ejercicios.map(x => nombreDe(x.ejercicio)) })), laDeHoy = rutinas.find(x => x.nombre === sigue.sesion);
  const pasadas = diasGym.filter(k => k !== h).reverse().slice(0, 30).map(k => ({ k: k, ej: [...new Set(series.filter(x => x.day === k).map(x => nombreDe(ejercicioDe(x.name))))] }));
  const sug = laDeHoy.ej[0].split(': ')[0];
  // Racha: semanas seguidas cumplidas (la de ahora suma cuando llegas)
  const metaD = p.dias.length, enSemana = l => diasGym.filter(k => k >= l && k < sumarDias(l, 7)).length, cumple = l => enSemana(l) >= Math.min(3, metaD);
  let racha = cumple(lunes) ? 1 : 0;
  for (let l = sumarDias(lunes, -7); cumple(l); l = sumarDias(l, -7)) racha++;
  const diasPeso = Object.keys(b.pesos).sort(), entre = (a, z) => diasPeso.filter(k => k > sumarDias(h, -a) && k <= sumarDias(h, -z)).map(k => b.pesos[k]);
  const prom7 = promedioDe(entre(7, 0)), promAnt = promedioDe(entre(14, 7));
  const cints = Object.keys(b.cinturas).sort(), cintU = cints.length ? b.cinturas[cints[cints.length - 1]] : null, dato = (o, k) => o[k] === undefined ? null : o[k];
  const zonas = {};
  series.filter(x => difDias(x.day, h) < 7).forEach(x => {
    const n = x.sets.filter(s => s.t !== 'C' && s.r > 0).length, e = enCat(ejercicioDe(x.name));
    (e ? e.zonas : []).forEach(q => { zonas[q.z] = (zonas[q.z] || 0) + n * q.w; });
  });
  // Descarga: la mitad o más de lo que entrenas seguido dejó de mejorar (con el peso de hoy se sabe si estás bajando)
  const est = PLAN.estancados(lista, h, PLAN.rumbo(Object.assign({}, p, { peso: ultimoPesoLocal(b) || p.peso })).id === 'bajar'), descarga = est.candidatos >= 3 && est.lista.length / est.candidatos >= 0.5 ? { estancados: est.lista.map(x => x.ejercicio) } : null;
  const ayer = sumarDias(h, -1), prot7 = Object.keys(b.prot).filter(k => k < h && difDias(k, h) <= 7).map(k => b.prot[k].g).filter(Boolean), trotes = trotesLocales(b, lunes), finMes = sumarDias(b.inicio || h, 27);
  return {
    local: true, today: diaCorto(h), todayKey: h, nombre: p.nombre, dueno: false, perfil: true, scriptVersion: '9.4', ia: !!claveIA(),
    planHoy: { nombre: laDeHoy.nombre, ej: laDeHoy.ej, hoy: !!toca, dia: sigue.dia }, pasadas: pasadas, perfilPlan: p, cambios: b.cambios, maquinas: b.maquinas,
    chips: grupos, grupos: grupos, sugGrupo: sug, ultimoGrupo: ultG ? grupoDe(ultG) : '', ultimoGrupoFecha: ultG ? ultG.day : '', bloquePara: grupos.reduce((a, g) => { a[g] = 'A'; return a; }, {}),
    exercises: lista, metaDias: metaD, dias: b.cfg.dias || p.dias, descargaCarrera: false, carrera: b.cfg.carrera || null, plan: null, logros: null, fotos: null, pareja: [], memoria: memoriaIA(),
    mes: b.inicio && h <= finMes ? { van: diasGym.filter(k => k >= b.inicio).length, meta: m.mes.meta, fin: finMes } : null,
    pesoHoy: dato(b.pesos, h), ultimoPeso: ultimoPesoLocal(b), promedio7: prom7, n7: entre(7, 0).length,
    protHoy: b.prot[h] || { g: 0, detalle: '' }, protAyer: b.prot[ayer] ? Object.assign({ k: ayer }, b.prot[ayer]) : null, metaProteina: b.cfg.metaProteina || m.p, foco: b.cfg.foco || 'balanceado',
    comidas: b.cfg.comidas || [], diaTipico: b.cfg.diaTipico || null, nutricion: b.cfg.nutricion || null,
    cuerpo: { base: cints.length ? b.cinturas[cints[0]] : null, actual: cintU, meta: b.cfg.metaCintura || null,
      serie: [...new Set(diasPeso.concat(cints))].sort().map(k => ({ d: ddmm(k), peso: dato(b.pesos, k), cint: dato(b.cinturas, k) })) },
    trotes: trotes,
    resumen: { promedio7: prom7, cambioSemana: prom7 !== null && promAnt !== null ? Math.round((prom7 - promAnt) * 100) / 100 : null,
      cintura: cintU, cambioCintura: cints.length > 1 ? Math.round((cintU - b.cinturas[cints[0]]) * 10) / 10 : null,
      gymDias7: diasGym.filter(k => difDias(k, h) < 7).length, protProm7: prot7.length ? Math.round(promedioDe(prot7)) : null,
      serie30: diasPeso.filter(k => difDias(k, h) <= 30).map(k => ({ d: ddmm(k), v: b.pesos[k] })), musculos: [], zonas7: zonas, zonasDias: [], records: recordsLocales(lista, series),
      semana: [0, 1, 2, 3, 4, 5, 6].map(i => diasGym.includes(sumarDias(lunes, i))), diasSemana: enSemana(lunes), racha: racha, km7: trotes.km7, descarga: descarga, subir: [], sheetUrl: '' }
  };
}
