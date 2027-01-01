// «¿Qué vamos a entrenar hoy?»: cada día eliges qué toca, qué músculo o qué rutina. Al empezar ves la rutina completa y, al abrir un ejercicio, solo ese.
// Vive dentro de Entrenar cuando el ajuste flujoDia está prendido (pintarEntrenar pasa por aquí). Las series, el peso y el guardado son los de siempre.
// (Parte de la app: se carga después de bienvenida.js; ver el orden en index.html)

const flujoDia = () => !!DATA && ajuste('flujoDia', enLocal());
// La rutina de hoy: { tipo, zonas: [músculos elegidos], origen, cal: [{ id, t, d, min, ok }], ej: [nombres], act: [los que haces a la vez], ver: '' la rutina completa, 'cal' o el ejercicio en foco, empezada, meta }
const rutinaHoy = () => LS.get('gym_rut_' + hoy(), null);
const guardarRutina = r => LS.set('gym_rut_' + hoy(), r);
/** @type {any} */
let DIA = { paso: '', tipo: '', zonas: [], k: '', filtro: '', mus: '', q: '', eleg: [], edita: '', editar: false, modo: 'agregar', de: '', y: 0, foco: false };   // dónde vas en las pantallas (no se guarda)
let PINTANDO_DIA = false;
const MAX_A_LA_VEZ = 3;

const TIPOS_DIA = { Push: ['Push', 'Pecho, hombros y tríceps'], Pull: ['Pull', 'Espalda y bíceps'], Legs: ['Pierna', 'Cuádriceps, femoral y glúteo'], Core: ['Core', 'Abdomen y espalda baja'],
  Full: ['Cuerpo completo', 'Un poco de todo'], Trote: ['Cardio', 'Correr o caminar'] };
const MUSCULOS_DIA = {
  Push: [['Pecho', ['Pecho medio', 'Pecho superior']], ['Pecho superior', ['Pecho superior']], ['Hombros', ['Deltoide frontal', 'Deltoide lateral']], ['Tríceps', ['Tríceps']]],
  Pull: [['Espalda ancha', ['Dorsal']], ['Espalda media', ['Espalda media']], ['Trapecio', ['Trapecio']], ['Hombro posterior', ['Deltoide posterior']], ['Bíceps', ['Bíceps']], ['Antebrazo', ['Antebrazo']]],
  Legs: [['Cuádriceps', ['Cuádriceps']], ['Femoral', ['Isquiosurales']], ['Glúteos', ['Glúteo']], ['Pantorrilla', ['Pantorrilla']], ['Aductores', ['Aductores']], ['Abductores', ['Glúteo medio']]],
  Core: [['Abdomen', ['Abdomen']], ['Oblicuos', ['Oblicuos']], ['Espalda baja', ['Lumbar']]],
  Full: [['Pecho', ['Pecho medio', 'Pecho superior']], ['Espalda', ['Dorsal', 'Espalda media']], ['Hombros', ['Deltoide frontal', 'Deltoide lateral', 'Deltoide posterior']], ['Brazos', ['Bíceps', 'Tríceps']],
    ['Piernas', ['Cuádriceps', 'Isquiosurales', 'Glúteo', 'Pantorrilla']], ['Abdomen', ['Abdomen', 'Oblicuos']]]
};
const OBJETIVO_TXT = { musculo: 'ganar músculo', grasa: 'bajar grasa', fuerza: 'ganar fuerza', condicion: 'mejorar tu condición' };
// Para elegir de cualquier parte del cuerpo ('' = lo que va con hoy; '*' = todo)
const MUS_DIA = [['*', 'Todo'], ['Pecho', ['Pecho medio', 'Pecho superior']], ['Espalda', ['Dorsal', 'Espalda media', 'Trapecio', 'Lumbar']], ['Hombros', ['Deltoide frontal', 'Deltoide lateral', 'Deltoide posterior']],
  ['Bíceps', ['Bíceps', 'Antebrazo']], ['Tríceps', ['Tríceps']], ['Abdomen', ['Abdomen', 'Oblicuos']], ['Piernas', ['Cuádriceps', 'Isquiosurales', 'Aductores', 'Glúteo medio', 'Pantorrilla']], ['Glúteos', ['Glúteo', 'Glúteo medio']]];
const EQUIPOS_DIA = [['', 'Todos'], ['maq', 'Máquina'], ['polea', 'Polea'], ['manc', 'Mancuerna'], ['barra', 'Barra'], ['libre', 'Sin peso']];
const equipoDe = e => { const m = e.modalidad || ''; return /mancuerna/i.test(m) ? 'manc' : /polea/i.test(m) ? 'polea' : /placas|discos|m[aá]quina|smith/i.test(m) ? 'maq' : e.sinPeso || /corporal/i.test(m) ? 'libre' : /barra/i.test(m) ? 'barra' : 'maq'; };
const EQUIPO_TXT = { maq: 'Máquina', polea: 'Polea', manc: 'Mancuerna', barra: 'Barra', libre: 'Sin peso' };
const perfilDia = () => DATA.perfilPlan || { objetivo: 'musculo', exp: 1, min: 60, equipo: 'c', molestias: [], zonas: [], dias: DATA.dias || [], edad: 30 };
const zonaDe = e => { const p = (e.zonas || []).filter(x => x.w === 1); return p.length ? p[0].z : ((e.zonas || [])[0] || {}).z || ''; };
const delDia = (e, tipo) => tipo === 'Full' ? GRUPOS3.concat(['Core']).includes(e.group) : e.group === tipo;
const trabajaZonas = (e, zonas) => !zonas.length || (e.zonas || []).some(x => x.w === 1 && zonas.includes(x.z));
// Los músculos tocados, como lista de zonas del cuerpo
const zonasElegidas = (tipo, nombres) => (MUSCULOS_DIA[tipo] || []).filter(x => nombres.includes(x[0])).map(x => x[1]);

/* ----- Armar la rutina ----- */
function sugeridaDia(tipo, nombres) {
  const z = zonasElegidas(tipo, nombres);
  if (DATA.local) return conCambios(PLAN.sugerida(perfilDia(), tipo, z).ejercicios.map(x => x.ejercicio), DATA.cambios).map(n => DATA.exercises.find(e => e.ejercicio === n)).filter(Boolean).map(e => e.name);
  // Con hoja: los tuyos primero, hasta llenar una hora. Con «Mi configuración inicial» (v12.7), primero los del plan que
  // estén en tu Catálogo, y el tiempo y el número de ejercicios salen de tus respuestas
  const p = DATA.perfilPlan, sug = p ? PLAN.sugerida(p, tipo, z).ejercicios : null;
  const tope = p ? Math.max(20, (Number(p.min) || 60) - 8) : 52, max = sug ? Math.max(2, Math.min(7, sug.length)) : 7;
  const l = sug ? sug.map(x => DATA.exercises.find(e => e.ejercicio === x.ejercicio && delDia(e, tipo))).filter(Boolean).map(e => e.name).slice(0, max) : [];
  const de = g => ordenGrupo(g).flat().filter(e => trabajaZonas(e, z.flat()));
  const cand = tipo === 'Full' ? GRUPOS3.map(g => de(g).slice(0, 2)).flat() : de(tipo);
  cand.forEach(e => { if (l.length < max && !l.includes(e.name) && (l.length < 2 || l.concat([e.name]).reduce((a, n) => a + minEjercicio(n, true), 0) <= tope)) l.push(e.name); });
  return l;
}
// Lo que hiciste otros días de este tipo: [{ k: fecha, ej: [nombres] }], lo más reciente primero
function rutinasPasadas(tipo) {
  let dias = DATA.pasadas;
  if (!dias) {
    const m = {};
    DATA.exercises.forEach(e => [...new Set((e.hist || []).map(x => x.d).concat(e.anterior && e.anterior.length ? [e.lastWhen] : []))].forEach(d => {
      const n = diasDesdeDM(d); if (n !== null && n > 0 && n < 120) (m[n] = m[n] || []).push(e.name); }));
    dias = Object.keys(m).map(Number).sort((a, b) => a - b).map(n => ({ k: sumarDias(hoy(), -n), ej: m[n] }));
  }
  return dias.map(d => ({ k: d.k, ej: d.ej.filter(n => exDe(n) && delDia(exDe(n), tipo)) }))
    .filter(d => tipo === 'Full' ? new Set(d.ej.map(n => exDe(n).group)).size >= 2 : d.ej.length >= (tipo === 'Core' ? 1 : 2)).slice(0, 8);
}
const sinPrevia = r => { const x = Object.assign({}, r); delete x.previa; return x; };
const nombreRutina = r => r.nombre || TIPOS_DIA[r.tipo][0];
function nuevaRutina(tipo, ej, origen, zonas) {
  const antes = rutinaHoy(), cal = PLAN.calentamiento(perfilDia(), tipo).map(c => Object.assign({ ok: false }, c));
  // Si ya calentaste hoy (cambiaste de rutina a la mitad), no se repite
  if (antes) cal.forEach(c => { const v = antes.cal.find(x => x.id === c.id); if (v) c.ok = v.ok; });
  /** @type {any} */
  const r = { tipo: tipo, zonas: zonas || [], origen: origen, cal: cal, ej: ej, act: [], ver: '', empezada: false, meta: Math.max(1, sugeridaDia(tipo, zonas || []).length) };
  // La que tenías no se pierde: «Volver a la que tenías» la regresa. Pasear por los días de una pasada no cuenta como tener otra
  const paseo = antes && antes.origen === 'pasada' && origen === 'pasada' && antes.tipo === tipo && !antes.empezada;
  const previa = antes && antes.ej.length && !paseo ? sinPrevia(antes) : antes ? antes.previa : null;
  if (previa) r.previa = previa;
  guardarRutina(r); OPEN = ''; DIA.edita = ''; DIA.editar = false;
  if (GRUPOS3.concat(['Core']).includes(tipo)) { GRUPO = tipo; GRUPO_MANUAL = true; GRUPO_DIA = hoy(); }
  return r;
}

/* ----- Tiempo y porcentaje ----- */
const trabajoDe = st => st.sets.filter(s => s.t !== 'C');
// Minutos que faltan de un ejercicio (o los que lleva completo): unos 40 s por serie, su descanso y el cambio de lugar
function minEjercicio(name, entero) {
  const ex = exDe(name), st = state[name];
  if (!ex || !st || (!entero && cardDone(name))) return 0;
  const faltan = st.sets.filter(s => entero || !s.ok), d = ex.descanso || ajuste('descanso', 90);
  return (faltan.filter(s => s.t !== 'C').length * (40 + d) + faltan.filter(s => s.t === 'C').length * 45 + (faltan.length === st.sets.length ? 45 : 0)) / 60;
}
function tiempoRutina(r) {
  const cal = r.cal.filter(c => !c.ok).reduce((a, c) => a + c.min, 0);
  let ej = r.ej.reduce((a, n) => a + minEjercicio(n), 0);
  // Dos a la vez: mientras descansas de uno haces el otro, así que se ahorra el descanso del más corto
  const juntos = r.act.filter(n => state[n] && !cardDone(n)).map(n => minEjercicio(n) * 0.6).sort((a, b) => b - a).slice(1);
  ej -= juntos.reduce((a, x) => a + x, 0);
  return Math.max(0, Math.round(cal + ej));
}
const horaFin = min => new Date(Date.now() + min * 60000).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
// Cuánto llevas: cada ejercicio vale lo mismo y cuenta por series. Se mide contra lo que pide tu objetivo (o tu rutina, si es más larga)
function avanceRutina(r) {
  const parte = n => { const st = state[n]; if (!st) return 0; if (cardDone(n)) return 1; const t = trabajoDe(st); return t.length ? Math.min(0.95, t.filter(s => s.ok).length / t.length) : 0; };
  const de = Math.max(r.meta, r.ej.length), hechos = r.ej.filter(n => cardDone(n)).length, calOk = r.cal.filter(c => c.ok).length;
  return { de: de, hechos: hechos, pct: Math.round(r.ej.reduce((a, n) => a + parte(n), 0) / de * 100), cal: r.cal.length ? Math.round(calOk / r.cal.length * 100) : 100, calOk: calOk, faltan: Math.max(0, r.meta - r.ej.length) };
}
const plural = (n, uno, dos) => n + ' ' + (n === 1 ? uno : dos);

/* ----- Piezas ----- */
const volverDia = txt => html`<button class="dia-volver" ${on('diaAtras')}>${ICO_ATRAS}<span>${txt}</span></button>`;
const barraPct = (p, cls) => html`<div class="dia-barra ${cls || ''}"><i style="width:${Math.min(100, p)}%"></i></div>`;
function filaCal(c, i, marcar) {
  return html`<div class="dia-fila cal${c.ok ? ' ok' : ''}">${DIB('cal_' + c.id)}<div class="txt"><b>${c.t}</b><span>${c.d}</span></div><span class="min num">${c.min} min</span>${
    marcar ? html`<button class="dia-chk" role="checkbox" aria-checked="${c.ok ? 'true' : 'false'}" aria-label="${c.t}, hecho" ${on('diaCalentar', i)}>${crudo(ICO.check)}</button>`
      : html`<button class="dia-x" ${on('diaQuitarCal', i)} aria-label="Quitar ${c.t}">✕</button>`}</div>`;
}
function detalleFila(ex) {
  const t = trabajoDe(state[ex.name]), u = ex.anterior.length ? 'última ' + resumenSets(ex.anterior) : 'primera vez', ini = pesoInicio(ex);
  return t.length + ' × ' + ex.min + '–' + ex.max + (ex.sinPeso && ex.min >= 20 ? ' s' : '') + ', ' + u + (ini ? ': ' + txtRango(ini) : '');
}
// Para acomodar la rutina: ninguno es fijo, todos se mueven, se cambian por otro o se quitan
function filaEjercicio(n, i, r) {
  const ex = exDe(n), abre = DIA.edita === n;
  return html`<div class="dia-fila${abre ? ' abre' : ''}"><button class="cuerpo" ${on('diaEditar', n)} aria-expanded="${abre ? 'true' : 'false'}">${musculoSvg([zonaDe(ex)])}<div class="txt"><b>${ex.ejercicio}</b><span>${detalleFila(ex)}</span></div></button><span class="min num">${Math.max(1, Math.round(minEjercicio(n)))} min</span><button class="dia-x" ${on('diaQuitar', n)} aria-label="Quitar ${ex.ejercicio}">✕</button>${
      abre ? html`<div class="mas"><button ${on('diaCambio', n)}>Cambiar</button><button ${on('diaMover', n, -1)}${i ? '' : ' disabled'}>Subir</button><button ${on('diaMover', n, 1)}${i < r.ej.length - 1 ? '' : ' disabled'}>Bajar</button><button ${on('diaQuitar', n)}>Quitar</button><button class="ancho" ${on('editarEjercicio', n)}>Editar el ejercicio</button>${
        DATA.local ? html`<button class="ancho" ${on('diaNunca', n)}>No volver a ponerlo en mi plan</button>` : ''}</div>` : ''}</div>`;
}
// Entrenando: se toca para verlo solo a él; el círculo lo registra tal como estaba planeado
function filaViva(n, r, sigue) {
  const ex = exDe(n), st = state[n], hecho = cardDone(n), t = trabajoDe(st), van = t.filter(s => s.ok).length, log = sesion().log.find(l => l.name === n), junto = r.act.length > 1 && r.act.includes(n);
  const uDe = log ? log.unit : ex.unit, uA = unidadPref() || uDe;
  const det = hecho ? resumenSets(setsEn(log ? log.sets : ex.hoySets || [], uDe, uA)) + ' ' + (ex.sinPeso ? '' : uA) : van ? html`<em>${van} de ${t.length} series${junto ? ', a la vez' : ''}</em>` : junto ? html`<em>A la vez</em>` : detalleFila(ex);
  return html`<div class="dia-fila viva${hecho ? ' ok' : ''}${sigue ? ' sigue' : ''}"><button class="cuerpo" ${hecho ? on('abrir', n) : on('diaAbrir', n)}>${musculoSvg([zonaDe(ex)])}<div class="txt">${sigue ? html`<i>Sigue</i>` : ''}<b>${ex.ejercicio}</b><span>${det}</span></div></button>${
    hecho ? html`<span class="dia-chk">${crudo(ICO.check)}</span>` : html`<span class="min num">${Math.max(1, Math.round(minEjercicio(n)))} min</span><button class="dia-chk" ${on('diaHecho', n)} aria-label="Registrar ${ex.ejercicio} como estaba planeado">${crudo(ICO.check)}</button>`}${
    hecho && OPEN === n ? html`<div class="mas"><button ${on('corregir', n)}>Corregir</button>${st.uid ? html`<button ${on('diaDeshacer', n)}>Borrar registro</button>` : ''}</div>` : ''}</div>`;
}
const filaMas = txt => html`<button class="dia-mas" ${on('diaElegir')}><i>+</i><span>${txt}</span></button>`;
// La barra de abajo: cuánto llevas, cuánto falta para tu objetivo y a qué hora terminas
function pieDia(r) {
  const a = avanceRutina(r), min = tiempoRutina(r), obj = OBJETIVO_TXT[perfilDia().objetivo] || OBJETIVO_TXT.musculo;
  if (!r.empezada) {
    return html`<div class="pie-fin"><div><b>${min ? 'Terminas cerca de las ' + horaFin(min) : 'Agrega tu primer ejercicio'}</b><span>${min ? min + ' min si empiezas ahora' : ''}</span></div><b class="num">${Math.round(Math.min(1, r.ej.length / r.meta) * 100)} %</b></div>${
      barraPct(r.ej.length / r.meta * 100)}<p>${a.faltan ? html`Tienes ${r.ej.length} de ${plural(r.meta, 'ejercicio', 'ejercicios')} para ${obj}. ${a.faltan === 1 ? 'Te falta 1.' : 'Te faltan ' + a.faltan + '.'}` : html`Con ${plural(r.ej.length, 'ejercicio', 'ejercicios')} cumples lo de hoy para ${obj}.`}</p>` +
      html`<button class="btn block" ${on('diaEmpezar')}${r.ej.length ? '' : ' disabled'}>Empezar</button>`;
  }
  const quedan = a.de - a.hechos;
  return html`<div class="pie-dos"><div><span>Calentamiento</span><b class="num">${a.cal} %</b>${barraPct(a.cal, 'cal')}</div><div><span>Rutina</span><b class="num">${a.pct} %</b>${barraPct(a.pct)}</div></div>` +
    html`<p>${a.pct >= 100 ? html`Cumpliste lo de hoy para ${obj}.` : html`${quedan === 1 ? 'Te falta 1 ejercicio' : 'Te faltan ' + quedan + ' ejercicios'} para ${obj}`}</p>`;
}
const finDia = r => { const m = tiempoRutina(r); return m ? ', terminas ' + horaFin(m) : ''; };
function actualizarPie() {
  const el = $('diaPie'), f = $('diaFin'), r = rutinaHoy();
  if (f && r) f.textContent = finDia(r);
  if (el && r && DIA.paso !== 'musculo') el.innerHTML = html`${crudo(pieDia(r))}`;
}

/* ----- 1. ¿Qué vamos a entrenar hoy? ----- */
function verTipos() {
  const pl = DATA.planHoy, dib = { Push: 'push', Pull: 'pull', Legs: 'pierna', Core: 'core', Full: 'full', Trote: 'condicion' };
  const r = rutinaHoy(), sigue = r && (r.ej.length || r.empezada) ? r : null, av = sigue ? avanceRutina(r) : null;
  const min = pl ? Math.round(pl.ej.reduce((a, n) => a + minEjercicio(n, true), 0) + 8) : 0;
  return html`<h1 class="dia-t">¿Qué vamos a entrenar hoy?</h1><div class="dia-cuad">${Object.keys(TIPOS_DIA).map(t => html`<button class="dia-op" ${on('diaTipo', t)}>${DIB(dib[t])}<b>${TIPOS_DIA[t][0]}</b><small>${TIPOS_DIA[t][1]}</small></button>`)}</div>` +
    html`${sigue ? html`<button class="dia-plan" ${on('diaVolver')}><span><b>Seguir con tu rutina de ${(r.nombre || TIPOS_DIA[r.tipo][0]).toLowerCase()}</b><small>${r.empezada ? av.pct + ' % hecho' : plural(r.ej.length, 'ejercicio', 'ejercicios') + ', sin empezar'}</small></span>${ICO_FLECHA}</button>` : pl ? html`<button class="dia-plan" ${on('diaPlan')}><span><b>${pl.hoy ? 'Tu plan de hoy' : 'Hoy descansas. Lo que sigue'}: ${pl.nombre}</b><small>${pl.ej.length} ejercicios, ${min} min</small></span>${ICO_FLECHA}</button>` : ''}${sigue ? html`<button class="link dia-saltar" ${on('diaQuitarRutina')}>Quitar esta rutina</button>` : ''}${verCompartidas()}`;
}
/* ----- 2. Qué músculos, la sugerida o una pasada ----- */
function verMusculos() {
  const t = DIA.tipo, tiles = MUSCULOS_DIA[t].filter(x => DATA.exercises.some(e => delDia(e, t) && trabajaZonas(e, x[1]))), pas = rutinasPasadas(t), sug = sugeridaDia(t, DIA.zonas), obj = OBJETIVO_TXT[perfilDia().objetivo];
  return html`${volverDia('Qué entrenar')}<h1 class="dia-t">${TIPOS_DIA[t][0]}</h1><div class="dia-dos"><button class="dia-atajo pri" ${on('diaSugerida')}><b>Rutina sugerida</b><small>${sug.length} ejercicios para ${obj}${DIA.zonas.length ? ', con los músculos que elegiste' : ''}</small></button>` +
    html`<button class="dia-atajo" ${on('diaPasadas')}${pas.length ? '' : ' disabled'}><b>Utilizar rutinas pasadas</b><small>${pas.length ? 'La última: ' + diaCorto(pas[0].k) : 'Aquí saldrán las que hagas'}</small></button></div>` +
    html`<h2 class="dia-h2">O elige qué músculos trabajar</h2><div class="dia-cuad">${tiles.map(x => html`<button class="dia-op${DIA.zonas.includes(x[0]) ? ' on' : ''}" aria-pressed="${DIA.zonas.includes(x[0]) ? 'true' : 'false'}" ${on('diaZona', x[0])}>${musculoSvg(x[1])}<b>${x[0]}</b></button>`)}</div>` +
    html`<div class="dia-pie" id="diaPie"><button class="btn block" ${on('diaNueva')}>${DIA.zonas.length ? 'Armar con ' + DIA.zonas.join(' y ').replace(/ y (?=.* y )/g, ', ').toLowerCase() : 'Armar mi propia rutina'}</button></div>`;
}
/* ----- 3. La rutina: calentamiento, ejercicios y a qué hora terminas ----- */
function verRutina(r) {
  const pas = r.origen === 'pasada' ? rutinasPasadas(r.tipo) : [], obj = OBJETIVO_TXT[perfilDia().objetivo];
  const de = { sugerida: 'Sugerida para ' + obj, pasada: 'Lo que hiciste ese día', plan: 'De tu plan', compartida: 'Te la compartieron', nueva: 'Agrega los ejercicios que quieras' }[r.origen] || '';
  return html`<div class="dia-cab">${volverDia('Cambiar')}<button class="link" ${on('diaQuitarRutina')}>Quitar esta rutina</button></div><div class="co-tit"><h1 class="dia-t">${r.nombre || TIPOS_DIA[r.tipo][0]}</h1>${r.ej.length ? html`<button class="co-btn" ${on('compartirRutina')}>Compartir</button>` : ''}</div><p class="dia-s">${de}</p>${r.previa ? html`<button class="dia-plan" ${on('diaPrevia')}><span><b>Volver a la que tenías: ${nombreRutina(r.previa)}</b><small>${plural(r.previa.ej.length, 'ejercicio', 'ejercicios')}${r.previa.empezada ? ', ya empezada' : ''}</small></span>${ICO_FLECHA}</button>` : ''}${
    pas.length ? html`<div class="dia-chips" role="group" aria-label="Rutinas pasadas">${pas.map(d => html`<button class="${d.k === r.k ? 'on' : ''}" aria-pressed="${d.k === r.k ? 'true' : 'false'}" ${on('diaPasada', d.k)}>${diaCorto(d.k)}</button>`)}</div>` : ''}` +
    html`${r.cal.length ? html`<h2 class="dia-h2">Calentamiento<span class="num">${r.cal.reduce((a, c) => a + c.min, 0)} min</span></h2><div class="dia-lista">${r.ej.length ? r.cal.map((c, i) => filaCal(c, i, false))
      : html`<div class="dia-fila">${DIB('cal_' + r.cal[0].id)}<div class="txt"><b>${plural(r.cal.length, 'movimiento', 'movimientos')} para entrar en calor</b><span>Van antes de tus ejercicios</span></div></div>`}</div>` : ''}` +
    html`<h2 class="dia-h2">Ejercicios${r.ej.length ? html`<span class="num">${Math.round(r.ej.reduce((a, n) => a + minEjercicio(n), 0))} min</span>` : ''}</h2>${r.ej.length ? cuantosEj(r) : ''}<div class="dia-lista">${r.ej.map((n, i) => filaEjercicio(n, i, r))}${filaMas(r.ej.length ? 'Agregar otro ejercicio' : 'Agregar ejercicio')}</div>` +
    html`<div class="dia-pie" id="diaPie">${crudo(pieDia(r))}</div>`;
}
/* ----- Lista para elegir ejercicios: agregar varios, uno para hacer a la vez, o cambiar uno por otro ----- */
const sinAcento = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Cada palabra que escribes, en cualquier orden: "remo máquina", "polea tríceps"
const buscaEj = (e, q) => { const t = sinAcento(e.ejercicio + ' ' + e.musculo + ' ' + EQUIPO_TXT[equipoDe(e)]); return q.split(/\s+/).every(w => t.includes(w)); };
function listaElegir(r) {
  const z = zonasElegidas(r.tipo, r.zonas).flat(), q = sinAcento(DIA.q.trim()), mol = perfilDia().molestias || [], eq = perfilDia().equipo, modo = DIA.modo, de = modo === 'cambio' ? exDe(DIA.de) : null;
  const zm = (MUS_DIA.find(x => x[0] === DIA.mus) || [])[1], musculo = e => Array.isArray(zm) ? trabajaZonas(e, zm) : DIA.mus === '*' ? true : de ? zonaDe(e) === zonaDe(de) || e.musculo === de.musculo : delDia(e, r.tipo) && trabajaZonas(e, z);
  const l = DATA.exercises.filter(e => !/^Otro ejercicio/.test(e.ejercicio) && !(modo === 'junto' ? r.act : r.ej).includes(e.name) && state[e.name] && !state[e.name].done && (q ? buscaEj(e, q) : musculo(e)) && (!DIA.filtro || equipoDe(e) === DIA.filtro));
  const duele = e => (e.ev || []).filter(x => mol.includes(x)), tuyo = e => (e.propio ? 3 : 0) + (e.anterior.length ? 2 : 0) + (e.bloque ? 1 : 0) + (de && e.variante && e.variante === de.variante ? 4 : 0);
  l.sort((a, b) => (duele(a).length ? 1 : 0) - (duele(b).length ? 1 : 0) || tuyo(b) - tuyo(a));
  const fila = e => { const si = DIA.eleg.includes(e.name), d = duele(e);
    return html`<button class="dia-fila sel${si ? ' on' : ''}"${modo === 'agregar' ? html` aria-pressed="${si ? 'true' : 'false'}"` : ''} ${on(modo === 'junto' ? 'diaSumar' : modo === 'cambio' ? 'diaCambiaPor' : 'diaMarcarEj', e.name)}>${musculoSvg([zonaDe(e)])}<div class="txt"><b>${e.ejercicio}</b><span>${EQUIPO_TXT[equipoDe(e)]}${e.inc < 0 ? ', el peso te ayuda' : ''}${e.propio ? ', tuyo' : ''}${
      e.anterior.length ? ', última ' + resumenSets(e.anterior) : ''}${d.length ? html`<em>Carga ${d.map(x => PUNTOS_DOLOR[x][0].toLowerCase()).join(' y ')}</em>` : ''}</span></div>${modo === 'agregar' ? html`<i class="dia-mk">${crudo(ICO.check)}</i>` : ''}</button>`; };
  const mios = modo === 'junto' ? l.filter(e => r.ej.includes(e.name)) : [], otros = l.filter(e => !mios.includes(e));
  return html`${l.length ? '' : html`<p class="dia-vacio">No hay ejercicios con ese filtro.${DIA.filtro ? html` <button class="link" ${on('diaFiltro', '')}>Ver todos</button>` : ''}</p>`}${
    mios.length ? html`<h2 class="dia-h2 chica">De tu rutina</h2>${mios.map(fila)}${otros.length ? html`<h2 class="dia-h2 chica">Otros ejercicios</h2>` : ''}` : ''}${otros.map(fila)}${
    html`<button class="dia-mas" ${on('abrirNuevo')}><i>+</i><span>¿No está? Agregar un ejercicio nuevo</span></button>`}${eq === 'm' && !q ? html`<p class="dia-vacio">Marcaste que entrenas en casa: los de máquina y polea piden gimnasio.</p>` : ''}`;
}
function verElegir(r) {
  const modo = DIA.modo, chip = (x, act, fn) => html`<button class="${act ? 'on' : ''}" aria-pressed="${act ? 'true' : 'false'}" ${on(fn, x[0])}>${x[1]}</button>`;
  const mus = (modo === 'junto' ? /** @type {any[]} */ ([]) : [['', modo === 'cambio' ? 'Parecidos' : 'Lo de hoy']]).concat(MUS_DIA.map(x => [x[0], x[0] === '*' ? x[1] : x[0]]));
  return html`${volverDia(modo === 'junto' ? 'Regresar' : 'Tu rutina')}<h1 class="dia-t">${modo === 'junto' ? '¿Cuál haces a la vez?' : modo === 'cambio' ? 'Cambiar ' + exDe(DIA.de).ejercicio : 'Agregar ejercicios'}</h1>${
    modo === 'junto' ? html`<p class="dia-s">Una serie de cada uno. El descanso llega al completar la vuelta.</p>` : ''}<input class="buscar" id="diaQ" type="search" placeholder="Buscar en todo el catálogo" value="${DIA.q}" ${ev('input', 'diaBuscar', VALOR)}>` +
    html`<div class="dia-chips" role="group" aria-label="Parte del cuerpo">${mus.map(x => chip(x, DIA.mus === x[0], 'diaMus'))}</div><div class="dia-chips eq" role="group" aria-label="Equipo">${EQUIPOS_DIA.map(x => chip(x, DIA.filtro === x[0], 'diaFiltro'))}</div><div class="dia-lista" id="diaLista">${listaElegir(r)}</div>` +
    (modo === 'agregar' ? html`<div class="dia-pie" id="diaPie2"><button class="btn block" ${on('diaAgregar')}${DIA.eleg.length ? '' : ' disabled'}>${DIA.eleg.length ? 'Agregar ' + plural(DIA.eleg.length, 'ejercicio', 'ejercicios') : 'Elige uno o varios'}</button></div>` : '');
}
/* ----- 4. Entrenando: la rutina completa ----- */
function verEntrenando(r) {
  const ses = sesion(), calOk = r.cal.filter(c => c.ok).length, pend = r.ej.filter(n => !cardDone(n)), sig = pend.find(n => state[n].sets.some(s => s.ok)) || pend[0], todo = r.ej.length > 0 && !pend.length;
  return html`${sesionActiva() ? html`<div class="sesbar"><span class="dotlive"></span><div><b id="sesT">${minutos(Date.now() - ses.start)}</b><div class="fin">${plural(seriesSesion(), 'serie', 'series')}<span id="diaFin">${finDia(r)}</span></div></div><button class="btn" ${on('terminarSesion')}>Terminar</button></div>` : ''}` +
    html`${todo ? html`<div class="dia-listo"><i>${crudo(ICO.check)}</i><h2>Terminaste tu rutina</h2><button class="btn block" ${on('terminarSesion')}>Ver mi resumen</button></div>` : ''}` +
    html`<h2 class="dia-h2">${r.nombre || TIPOS_DIA[r.tipo][0]}${r.ej.length ? html`<span class="co-links">${DIA.editar ? '' : html`<button class="link" ${on('compartirRutina')}>Compartir</button>`}<button class="link" ${on('diaModoEditar')}>${DIA.editar ? 'Listo' : 'Editar'}</button></span>` : ''}</h2>${DIA.editar ? cuantosEj(r) : ''}<div class="dia-lista">${
      r.cal.length && !DIA.editar ? html`<div class="dia-fila viva cal${calOk === r.cal.length ? ' ok' : ''}${!calOk && !r.ej.some(n => state[n].sets.some(s => s.ok) || cardDone(n)) ? ' sigue' : ''}"><button class="cuerpo" ${on('diaVer', 'cal')}>${DIB('cal_' + r.cal[0].id)}<div class="txt"><b>Calentamiento</b><span>${calOk ? calOk + ' de ' + r.cal.length + ' listos' : plural(r.cal.length, 'movimiento', 'movimientos')}</span></div></button><span class="min num">${r.cal.reduce((a, c) => a + c.min, 0)} min</span><button class="dia-chk" role="checkbox" aria-checked="${calOk === r.cal.length ? 'true' : 'false'}" aria-label="Calentamiento hecho" ${on('diaCalTodo')}>${crudo(ICO.check)}</button></div>` : ''}${
      r.ej.map((n, i) => DIA.editar && !cardDone(n) ? filaEjercicio(n, i, r) : filaViva(n, r, n === sig && (calOk || !r.cal.length || state[n].sets.some(s => s.ok) || pend.length < r.ej.length)))}${filaMas('Agregar otro ejercicio')}</div>` +
    html`${pend.length && !DIA.editar ? html`<button class="dia-plan" ${on('diaTodo')}><span><b>Registrar todo de una vez</b><small>Entrena sin el teléfono y al final solo confirmas</small></span>${ICO_FLECHA}</button>` : ''}<button class="link dia-saltar" ${on('diaOtraRutina')}>Entrenar otra cosa</button><button class="link dia-saltar quitar" ${on('diaQuitarRutina')}>Quitar esta rutina</button><div class="dia-pie fina" id="diaPie">${crudo(pieDia(r))}</div>`;
}
/* ----- 5. Un ejercicio en foco: solo él (o los que haces a la vez, en pestañas) ----- */
function verFoco(r) {
  const cal = r.ver === 'cal', cuenta = n => { const t = trabajoDe(state[n]); return t.filter(s => s.ok).length + '/' + t.length; };
  // Con dos a la vez, se señala al que le toca (el que lleva menos series)
  const van = r.act.map(n => trabajoDe(state[n]).filter(s => s.ok).length), turno = r.act.length > 1 && Math.max.apply(null, van) > Math.min.apply(null, van) ? r.act[van.indexOf(Math.min.apply(null, van))] : '';
  let h = html`<div class="foco-top">${volverDia('Rutina')}${sesionActiva() ? html`<span class="num" id="sesT">${minutos(Date.now() - sesion().start)}</span>` : ''}${
    !cal && r.act.length < MAX_A_LA_VEZ ? html`<button class="foco-mas" ${on('diaOtro')} aria-label="Hacer otro ejercicio a la vez"><b>+</b> A la vez</button>` : html`<span></span>`}</div>`;
  if (cal) return h + html`<h1 class="dia-t">Calentamiento</h1><div class="dia-lista">${r.cal.map((c, i) => filaCal(c, i, true))}</div><button class="btn block foco-ok" ${on('diaCalTodo')}>Ya calenté</button>`;
  if (r.act.length > 1) h += html`<div class="dia-pest" role="tablist" aria-label="Lo que haces a la vez">${r.act.map(n => html`<button role="tab" aria-selected="${r.ver === n ? 'true' : 'false'}" class="${r.ver === n ? 'on' : ''}${n === turno && n !== r.ver ? ' turno' : ''}" ${on('diaVer', n)}><b>${exDe(n).ejercicio}</b><small class="num">${cuenta(n)}${n === turno ? ', te toca' : ''}</small></button>`)}</div>`;
  const abre = OPEN; OPEN = r.ver;
  h += html`${tarjetaEjercicio(exDe(r.ver))}${r.act.length > 1 ? html`<button class="link dia-saltar" ${on('diaSoltar', r.ver)}>Dejar ${exDe(r.ver).ejercicio} para después</button>` : ''}${
    state[r.ver] && !state[r.ver].sets.some(s => s.ok) ? html`<button class="link dia-saltar quitar" ${on('diaQuitar', r.ver)}>Quitar ${exDe(r.ver).ejercicio} de la rutina</button>` : ''}`;
  OPEN = abre;
  return h;
}
function verFinDia(r) {
  const a = avanceRutina(r), obj = OBJETIVO_TXT[perfilDia().objetivo];
  return html`<div class="dia-listo"><i>${crudo(ICO.check)}</i><h1 class="dia-t">${a.pct >= 100 ? 'Rutina completa' : 'Sesión terminada'}</h1><b class="grande num">${a.pct} %</b><p>de lo que pedía hoy tu objetivo: ${obj}</p>${barraPct(a.pct)}<p>${plural(a.hechos, 'ejercicio hecho', 'ejercicios hechos')}. Mañana elegimos lo que sigue.</p>` +
    html`${a.hechos < r.ej.length ? html`<button class="btn ghost block" ${on('diaSeguir')}>Seguir con esta rutina</button>` : ''}<button class="btn ghost block" ${on('diaOtraRutina')}>Entrenar otra cosa</button></div>`;
}

/* ----- Pintar ----- */
// Pone al día la rutina con lo que pasó en la app: lo guardado sale de las pestañas, lo que abriste en otra parte entra
function alDiaRutina(r) {
  const antes = JSON.stringify(r);
  r.ej = r.ej.filter(n => exDe(n)); r.act = r.act.filter(n => r.ej.includes(n) && !cardDone(n));
  if (r.empezada && OPEN && exDe(OPEN) && !cardDone(OPEN) && OPEN !== r.ver) { if (!r.ej.includes(OPEN)) r.ej.push(OPEN); enfocar(r, OPEN); }
  // Terminaste el que veías: sigue el que haces a la vez o, si no hay, vuelve la rutina completa
  if (r.ver && r.ver !== 'cal' && !r.act.includes(r.ver)) r.ver = r.act[0] || '';
  // El descanso del par lo lleva la superserie de siempre (series.js); con tres, se descansa en cada serie
  const par = r.act.length === 2 ? r.act : null, s = superserie();
  if (par && (!s || !par.every(n => s.includes(n)))) LS.set('gym_super_' + hoy(), par); else if (!par && s) LS.del('gym_super_' + hoy());
  if (r.empezada) OPEN = OPEN && cardDone(OPEN) ? OPEN : r.ver === 'cal' ? '' : r.ver;
  if (JSON.stringify(r) !== antes) guardarRutina(r);
  return r;
}
// Las series de calentamiento de la barra se ponen solas al abrir el ejercicio (como en abrir())
function series_calienta(n) {
  const st = state[n];
  if (ajuste('calentamiento', true) && calientaConSeries(exDe(n)) && !st.edited && !st.sets.some(s => s.t === 'C')) agregarCalentamiento(n, true);
}
function enfocar(r, n) {
  if (!r.act.includes(n)) { r.act = [n]; series_calienta(n); }   // lo que dejaste a medias se queda en la rutina con sus series
  r.ver = n;
}
function pintarDia() {
  if (PINTANDO_DIA) return;
  PINTANDO_DIA = true;
  try {
    let r = rutinaHoy();
    // Abriste un ejercicio desde Músculos u otra parte sin haber elegido nada: se arma la rutina con ese
    if (!r && OPEN && exDe(OPEN) && !cardDone(OPEN)) { const n = OPEN; r = nuevaRutina(exDe(n).group, [n], 'nueva', []); r.empezada = true; r.ver = n; r.act = [n]; guardarRutina(r); DIA.paso = 'entrenar'; }
    // Lo abriste desde otra parte antes de empezar: se agrega a la rutina
    if (r && !r.empezada && OPEN && exDe(OPEN)) { if (!r.ej.includes(OPEN) && !cardDone(OPEN)) { r.ej.push(OPEN); guardarRutina(r); } OPEN = ''; DIA.paso = 'rutina'; }
    if (!DIA.paso || (!r && ['rutina', 'entrenar', 'elegir'].includes(DIA.paso))) DIA.paso = !r ? 'tipo' : r.empezada ? 'entrenar' : 'rutina';
    if (r) { const otro = OPEN && OPEN !== r.ver; r = alDiaRutina(r); if (r.empezada && otro && DIA.paso !== 'entrenar') DIA.paso = 'entrenar'; }
    const p = DIA.paso, fin = p === 'entrenar' && sesion().ended && !r.ver, foco = p === 'entrenar' && !fin && !!r.ver, regresa = DIA.foco && !foco;
    document.body.dataset.rut = p === 'cardio' ? 'Trote' : GRUPO || ''; document.body.dataset.dia = foco ? 'foco' : p; DIA.foco = foco;
    const h = foco ? verFoco(r) : avisoErrores() + (p === 'tipo' ? verTipos() + pendientesHoy(false, !DATA.descargaCarrera && !descargaActiva()) + pieFecha() : p === 'musculo' ? verMusculos() : p === 'cardio' ? volverDia('Qué entrenar') + vistaTrote() : p === 'elegir' ? verElegir(r) : p === 'rutina' ? verRutina(r) : fin ? verFinDia(r) : verEntrenando(r));
    ponerEntrenar(h, 0);
    if (regresa) window.scrollTo(0, p === 'entrenar' ? DIA.y : 0);   // la rutina, donde la dejaste
    ANIM_ABRE = ANIM_SET = ANIM_IA = null;
  } finally { PINTANDO_DIA = false; }
}
function irPaso(p) { DIA.paso = p; DIA.edita = ''; ANCLA = null; cerrarBuscarDia(); pintarEntrenar(); window.scrollTo(0, 0); }
function cerrarBuscarDia() { DIA.q = ''; DIA.eleg = []; DIA.filtro = ''; DIA.mus = DIA.modo === 'junto' ? '*' : ''; }

/* ----- Lo que se toca ----- */
function diaTipo(t) {
  hap('tecla');
  if (t === 'Trote') return irPaso('cardio');
  DIA.tipo = t; DIA.zonas = []; irPaso('musculo');
}
function diaPlan() { const r = nuevaRutina(tipoDeLista(DATA.planHoy.ej), DATA.planHoy.ej.slice(), 'plan', []); r.nombre = DATA.planHoy.nombre; r.meta = r.ej.length; guardarRutina(r); hap('tecla'); irPaso('rutina'); }
const tipoDeLista = l => { const g = [...new Set(l.map(n => exDe(n).group).filter(x => x !== 'Core'))]; return g.length === 1 ? g[0] : g.length ? 'Full' : 'Core'; };
function diaZona(z) { DIA.zonas = DIA.zonas.includes(z) ? DIA.zonas.filter(x => x !== z) : DIA.zonas.concat([z]); hap('tecla'); pintarEntrenar(); }
function diaSugerida() { nuevaRutina(DIA.tipo, sugeridaDia(DIA.tipo, DIA.zonas), 'sugerida', DIA.zonas.slice()); hap('tecla'); irPaso('rutina'); }
function diaNueva() { nuevaRutina(DIA.tipo, [], 'nueva', DIA.zonas.slice()); hap('tecla'); irPaso('rutina'); }
function diaPasadas() { diaPasada(rutinasPasadas(DIA.tipo)[0].k); }
function diaPasada(k) {
  const ant = rutinaHoy(), tipo = DIA.paso === 'rutina' && ant ? ant.tipo : DIA.tipo, d = rutinasPasadas(tipo).find(x => x.k === k);
  if (!d) return;
  const r = nuevaRutina(tipo, d.ej.slice(), 'pasada', []); r.k = k; guardarRutina(r); hap('tecla'); irPaso('rutina');
}
function diaEditar(n) { DIA.edita = DIA.edita === n ? '' : n; pintarEntrenar(); }
function conRutina(fn) { const r = rutinaHoy(); if (!r) return; fn(r); guardarRutina(r); pintarEntrenar(); }
function diaMover(n, d) { conRutina(r => { const i = r.ej.indexOf(n), j = i + d; if (j < 0 || j >= r.ej.length) return; r.ej.splice(i, 1); r.ej.splice(j, 0, n); hap('tecla'); }); }
function diaQuitar(n) {
  const r = rutinaHoy(), i = r.ej.indexOf(n);
  // v12.10: también desde el ejercicio abierto a media rutina; si era el que veías, vuelves a la rutina (o al que haces a la vez)
  if (OPEN === n) OPEN = '';
  conRutina(x => { x.ej.splice(i, 1); x.no = (x.no || []).concat([n]); x.act = x.act.filter(y => y !== n); if (x.ver === n) { x.ver = x.act[0] || ''; OPEN = x.ver; } });
  toast(exDe(n).ejercicio + ': fuera de la rutina', '', { txt: 'Deshacer', fn: () => conRutina(x => { if (!x.ej.includes(n)) x.ej.splice(i, 0, n); }) });
}
/* ----- Cuántos ejercicios (v13.9): la sugerida trae los que caben en tu tiempo, pero tú decides si quieres más o menos ----- */
const MIN_RUTINA = 1, MAX_RUTINA = 12;
// Los que siguen para esa rutina: primero el músculo que menos lleva, sin repetir el mismo movimiento, y antes lo que ya conoces
function siguientesDe(r) {
  const p = perfilDia(), z = zonasElegidas(r.tipo, r.zonas || []).flat(), van = r.ej.map(exDe).filter(Boolean), nunca = DATA.cambios || {};
  const cuenta = (f, v) => v ? van.filter(e => f(e) === v).length : 0, mov = e => e.variante || e.patron || '', cat = e => PLAN.CATALOGO.find(c => c.ejercicio === e.ejercicio);
  const cabe = e => {
    const c = cat(e);
    return delDia(e, r.tipo) && trabajaZonas(e, z) && !r.ej.includes(e.name) && !cardDone(e.name) && nunca[e.ejercicio] === undefined && !(r.no || []).includes(e.name) && !/^Otro ejercicio/.test(e.ejercicio) &&
      (!c || e.anterior.length > 0 || (c.eq.includes(p.equipo || 'c') && !c.ev.some(x => (p.molestias || []).includes(x)) && (p.exp || !c.niv)));
  };
  const peso = e => { const c = cat(e); return [cuenta(zonaDe, zonaDe(e)), cuenta(mov, mov(e)), e.anterior.length ? 0 : 1, !c || c.mas ? 1 : 0]; };
  return DATA.exercises.filter(cabe).map((e, i) => ({ n: e.name, p: peso(e).concat([i]) }))
    .sort((a, b) => { for (let i = 0; i < a.p.length; i++) if (a.p[i] !== b.p[i]) return a.p[i] - b.p[i]; return 0; }).map(x => x.n);
}
function diaCuantos(d) {
  const r = rutinaHoy(); if (!r) return;
  r.fuera = (r.fuera || []).filter(n => exDe(n) && !r.ej.includes(n) && !cardDone(n));
  if (d > 0) {
    // El que quitaste con el botón de menos es el primero en volver
    const n = r.fuera.pop() || siguientesDe(r)[0];
    if (r.ej.length >= MAX_RUTINA) return;
    if (!n) return toast('Ya no hay más ejercicios para esta rutina. Agrégalo tú desde la lista');
    r.ej.push(n);
  } else {
    // Se va el último que no has empezado
    const n = r.ej.slice().reverse().find(x => !cardDone(x) && !state[x].sets.some(s => s.ok));
    if (r.ej.length <= MIN_RUTINA) return;
    if (!n) return toast('Los que quedan ya los empezaste');
    r.ej.splice(r.ej.indexOf(n), 1); r.act = r.act.filter(x => x !== n); r.fuera.push(n);
  }
  r.meta = r.ej.length; DIA.edita = '';
  guardarRutina(r); hap('tecla'); pintarEntrenar();
}
function cuantosEj(r) {
  return html`<div class="dia-cuantos" role="group" aria-label="Cuántos ejercicios"><span>Cuántos ejercicios</span><button ${on('diaCuantos', -1)} aria-label="Uno menos"${r.ej.length > MIN_RUTINA ? '' : ' disabled'}>−</button><b class="num" aria-live="polite">${r.ej.length}</b><button ${on('diaCuantos', 1)} aria-label="Uno más"${r.ej.length < MAX_RUTINA ? '' : ' disabled'}>+</button></div>`;
}
function diaQuitarCal(i) { const c = rutinaHoy().cal[i]; conRutina(r => { r.cal.splice(i, 1); }); toast(c.t + ': fuera', '', { txt: 'Deshacer', fn: () => conRutina(r => { r.cal.splice(i, 0, c); }) }); }
function diaElegir(modo, de) { const r = rutinaHoy(); DIA.vuelve = r && r.empezada ? 'entrenar' : 'rutina'; DIA.modo = modo || 'agregar'; DIA.de = de || ''; hap('tecla'); irPaso('elegir'); }
function diaCambio(n) { diaElegir('cambio', n); }
function diaOtro() { diaElegir('junto'); }
function diaMus(m) { DIA.mus = m; hap('tecla'); pintarEntrenar(); }
function diaModoEditar() { DIA.editar = !DIA.editar; DIA.edita = ''; hap('tecla'); pintarEntrenar(); }
function diaFiltro(f) { DIA.filtro = f; pintarEntrenar(); }
// Mientras escribes solo cambia la lista (si se redibuja la casilla, el teclado de Google repite letras)
function diaBuscar(v) { DIA.q = v; $('diaLista').innerHTML = html`${listaElegir(rutinaHoy())}`; }
function diaMarcarEj(n) { DIA.eleg = DIA.eleg.includes(n) ? DIA.eleg.filter(x => x !== n) : DIA.eleg.concat([n]); hap('tecla'); pintarEntrenar(); }
function diaAgregar() { const l = DIA.eleg.slice(), v = DIA.vuelve || 'rutina', r = rutinaHoy(); r.ej = r.ej.concat(l.filter(n => !r.ej.includes(n))); guardarRutina(r); hap('ok'); irPaso(v); }
function diaEmpezar() {
  const r = rutinaHoy(); r.empezada = true; r.ver = ''; DIA.editar = false; DIA.edita = '';
  guardarRutina(r); desbloquearAudio(); iniciarSesion(); hap('serie'); irPaso('entrenar');
}
function diaVer(n) { if (!DIA.foco) DIA.y = window.scrollY; conRutina(r => { r.ver = n; OPEN = n === 'cal' ? '' : n; }); hap('tecla'); window.scrollTo(0, 0); }
function diaAbrir(n) { const r = rutinaHoy(); DIA.y = window.scrollY; enfocar(r, n); OPEN = n; guardarRutina(r); iniciarSesion(); hap('tecla'); ANCLA = null; pintarEntrenar(); window.scrollTo(0, 0); }
function diaSalir() { ANCLA = null; conRutina(r => { r.ver = ''; OPEN = ''; }); }
function diaCalentar(i) {
  const r = rutinaHoy(); r.cal[i].ok = !r.cal[i].ok; hap(r.cal[i].ok ? 'serie' : 'tecla'); iniciarSesion();
  const listo = r.cal.every(c => c.ok); if (listo) r.ver = '';
  guardarRutina(r); ANCLA = null; pintarEntrenar(); if (listo) toast('Calentamiento listo. Vamos con las series');
}
function diaCalTodo() { const si = !rutinaHoy().cal.every(c => c.ok); iniciarSesion(); hap(si ? 'ok' : 'tecla'); conRutina(r => { r.cal.forEach(c => { c.ok = si; }); r.ver = ''; OPEN = ''; }); }
function diaSumar(n) {
  const r = rutinaHoy();
  if (!r.ej.includes(n)) r.ej.splice(r.ej.indexOf(r.ver) + 1 || r.ej.length, 0, n);   // junto al que estás haciendo
  if (!r.act.includes(n) && r.act.length < MAX_A_LA_VEZ) { r.act.push(n); series_calienta(n); }
  r.ver = n; OPEN = n; guardarRutina(r); cerrarModal(); irPaso('entrenar'); hap('ok');
}
function diaSoltar(n) { conRutina(r => { r.act = r.act.filter(x => x !== n); r.ver = r.act[0] || ''; OPEN = r.ver; }); }
// Cambiaste un ejercicio por otro (máquina ocupada, otro equipo): toma su lugar; si ya llevaba series, se quedan los dos
function diaCambiar(de, a) {
  const r = flujoDia() && !FECHA ? rutinaHoy() : null;
  if (!r || !r.ej.includes(de) || de === a) return;
  const llevaba = state[de] && state[de].sets.some(s => s.ok), i = r.ej.indexOf(de);
  r.ej = r.ej.filter(n => n !== a); r.ej.splice(llevaba ? i + 1 : i, llevaba ? 0 : 1, a);
  r.act = llevaba ? r.act : r.act.map(n => n === de ? a : n); if (r.ver === de && r.act.includes(a)) { r.ver = a; OPEN = a; series_calienta(a); }
  guardarRutina(r);
}
// Elegiste por cuál cambiarlo: solo hoy, o con un toque más para siempre en tu plan
function diaCambiaPor(a) {
  const de = DIA.de, va = rutinaHoy().ej.includes(de);
  DIA.paso = DIA.vuelve || 'rutina';
  if (va) diaCambiar(de, a);
  irPaso(DIA.paso); hap('ok');
  const v = exDe(de), fijo = !DATA.local && (v.bloque === 'A' || v.bloque === 'B') && variantesDe(de).includes(exDe(a));
  toast('Solo hoy: ' + exDe(a).ejercicio, '', DATA.local || fijo ? { txt: 'Siempre', fn: () => fijo ? usarVariante(de, a, true) : diaSiempre(de, a) } : null);
}
function diaSiempre(de, a) {
  encolar('cambioPlan', [exDe(de).ejercicio, a ? exDe(a).ejercicio : '']);
  DATA.cambios = DATA.cambios || {}; ACCION_LOCAL.cambioPlan(DATA, exDe(de).ejercicio, a ? exDe(a).ejercicio : ''); LS.set('gym_data', DATA);
  toast(a ? 'En tu plan: ' + exDe(a).ejercicio : exDe(de).ejercicio + ': ya no sale en tu plan');
}
function diaNunca(n) { diaQuitar(n); diaSiempre(n, ''); }

/* ----- Registrar sin ir serie por serie ----- */
const faltaPeso = n => !exDe(n).sinPeso && trabajoDe(state[n]).some(s => vacio(s.w));
// Un toque: queda guardado con el peso y las repeticiones que tocaban
function diaHecho(n) {
  if (faltaPeso(n)) { diaAbrir(n); return toast('La primera vez pon el peso. La próxima ya se registra con un toque'); }
  const st = state[n], antes = JSON.stringify(st.sets);
  st.sets.forEach(s => { s.ok = true; }); guardar(n, false, true); OPEN = ''; pintarEntrenar(); hap('ok');
  toast(exDe(n).ejercicio + ': ' + resumenSets(st.sets.filter(s => s.t !== 'C')), '', { txt: 'Deshacer', fn: () => { diaDeshacer(n); st.sets = JSON.parse(antes); state[n].sets = st.sets; guardarWip(n); pintarEntrenar(); } });
}
function diaDeshacer(n) { deshacer(n); OPEN = ''; pintarEntrenar(); }
// Todo junto: una lista con lo planeado; corriges lo que cambió, quitas lo que no hiciste y confirmas una sola vez
/** @type {any[]} */
let TODO_DIA = [];
function diaTodo() {
  const r = rutinaHoy(), una = (l, k) => { const v = l.map(s => s[k]).filter(x => !vacio(x)); return v.length ? String(k === 'w' ? Math.max.apply(null, v.map(Number)) : v[0]) : ''; };
  TODO_DIA = r.ej.filter(n => !cardDone(n)).map(n => { const t = trabajoDe(state[n]), w = una(t, 'w'), p = una(t, 'r'); return { n: n, on: true, w: w, r: p, w0: w, r0: p }; });
  pintarTodoDia(); abrirModal('completa');
}
function pintarTodoDia() {
  const cuantos = TODO_DIA.filter(x => x.on).length;
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">¿Qué hiciste?</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div><p class="muted" style="margin:0 0 12px">Esto es lo que tocaba. Cambia lo que haya sido distinto y desmarca lo que no hiciste.</p><div class="dia-lista">${
    TODO_DIA.map((x, i) => { const ex = exDe(x.n), st = state[x.n], ser = trabajoDe(st).length, dato = (k, txt) => html`<label><input class="num" type="number" inputmode="decimal" min="0" value="${x[k]}" placeholder="0" aria-label="${txt} de ${ex.ejercicio}" ${ev('input', 'diaTodoDato', i, k, VALOR)}><span>${txt}${k === 'w' ? html`<small class="eq" id="todoEq${i}">${equivTxt(x.w, st.unit)}</small>` : ''}</span></label>`;
      return html`<div class="dia-fila todo${x.on ? ' ok' : ''}${x.mal ? ' mal' : ''}"><button class="dia-chk" role="checkbox" aria-checked="${x.on ? 'true' : 'false'}" aria-label="${ex.ejercicio}, lo hice" ${on('diaTodoSi', i)}>${crudo(ICO.check)}</button><div class="txt"><b>${ex.ejercicio}</b><div class="todo-datos"><span class="num">${plural(ser, 'serie', 'series')}</span>${ex.sinPeso ? '' : dato('w', st.unit)}${dato('r', ex.sinPeso && ex.min >= 20 ? 'seg' : 'reps')}</div></div></div>`; })}</div>` +
    html`<div class="acts"><button class="btn block" id="todoOk" ${on('diaTodoGuardar')}${cuantos ? '' : ' disabled'}>Registrar ${plural(cuantos, 'ejercicio', 'ejercicios')}</button></div>`;
}
function diaTodoDato(i, k, v) { TODO_DIA[i][k] = v; TODO_DIA[i].mal = false; const q = $('todoEq' + i); if (q && k === 'w') q.textContent = equivTxt(v, state[TODO_DIA[i].n].unit); const f = $('sheet').querySelectorAll('.todo')[i]; if (f) f.classList.remove('mal'); }
function diaTodoSi(i) { TODO_DIA[i].on = !TODO_DIA[i].on; hap('tecla'); const y = $('sheet').scrollTop; pintarTodoDia(); $('sheet').scrollTop = y; }
function diaTodoGuardar() {
  const l = TODO_DIA.filter(x => x.on);
  l.forEach(x => { x.mal = !(Number(x.r) > 0) || (!exDe(x.n).sinPeso && (vacio(x.w) || !(Number(x.w) >= 0))); });
  const mal = l.find(x => x.mal);
  if (mal) { pintarTodoDia(); $('sheet').querySelector('.todo.mal').scrollIntoView({ block: 'center' }); return toast('Pon el peso y las repeticiones de ' + exDe(mal.n).ejercicio); }
  l.forEach(x => {
    const st = state[x.n];
    trabajoDe(st).forEach(s => { if (!s.ok && (x.w !== x.w0 || vacio(s.w))) s.w = exDe(x.n).sinPeso ? 0 : Number(x.w); if (!s.ok && (x.r !== x.r0 || vacio(s.r))) s.r = Number(x.r); });
    st.sets.forEach(s => { s.ok = true; }); guardar(x.n, false, true);
  });
  OPEN = ''; cerrarModal(); conRutina(r => { r.ver = ''; }); window.scrollTo(0, 0); hap('pr');
  toast(plural(l.length, 'ejercicio registrado', 'ejercicios registrados'));
}
function diaVolver() { DIA.paso = ''; hap('tecla'); pintarEntrenar(); window.scrollTo(0, 0); }
function diaSeguir() { iniciarSesion(); DIA.paso = 'entrenar'; pintarEntrenar(); }
// v13.7: te equivocaste de rutina. Quitarla te deja como al abrir la app; lo que ya registraste no se toca
function diaQuitarRutina() {
  const r = rutinaHoy(); if (!r) return;
  const ses = sesion(), man = [GRUPO, GRUPO_MANUAL, GRUPO_DIA], sinNada = !!ses.start && !ses.log.length && !seriesSesion(), par = superserie();
  LS.del('gym_rut_' + hoy()); if (par) LS.del('gym_super_' + hoy());
  if (sinNada) { LS.del('gym_ses_' + hoy()); detenerRest(); soltarPantalla(); }   // el reloj que corría era de la que quitaste
  OPEN = ''; DIA.zonas = []; DIA.editar = false; GRUPO_MANUAL = false; hap('tecla'); irPaso('tipo');
  toast('Quitaste la rutina de ' + nombreRutina(r).toLowerCase() + (sinNada || !seriesSesion() ? '' : '. Lo que ya hiciste sigue guardado'), '', { txt: 'Deshacer', fn: () => {
    guardarRutina(r); if (par) LS.set('gym_super_' + hoy(), par); if (sinNada && !sesion().start) guardarSesion(ses);
    [GRUPO, GRUPO_MANUAL, GRUPO_DIA] = man; OPEN = ''; irPaso('');
  } });
}
// Vuelve la que tenías antes de tocar otra (y la de ahora queda como la anterior, por si te arrepientes otra vez)
function diaPrevia() {
  const r = rutinaHoy(); if (!r || !r.previa) return;
  const v = r.previa; v.cal.forEach(c => { const x = r.cal.find(y => y.id === c.id); if (x && x.ok) c.ok = true; });
  v.previa = r.ej.length ? sinPrevia(r) : null; if (!v.previa) delete v.previa;
  guardarRutina(v); OPEN = ''; if (GRUPOS3.concat(['Core']).includes(v.tipo)) { GRUPO = v.tipo; GRUPO_MANUAL = true; GRUPO_DIA = hoy(); }
  hap('tecla'); irPaso('');
}
// La rutina de hoy no se borra hasta que la quitas o armas otra: si te arrepientes, «Seguir con tu rutina» te regresa
function diaOtraRutina() { OPEN = ''; irPaso('tipo'); }
// El siguiente ejercicio de tu rutina (lo usa guardar(), en series.js)
function siguienteDia(actual) {
  const r = rutinaHoy();
  if (!r || !r.empezada) return '';
  if (!actual) return r.ver === 'cal' || !r.ver || cardDone(r.ver) ? '' : r.ver;   // solo se volvió a pintar: se queda en la pestaña donde ibas
  return r.act.find(n => n !== actual && !cardDone(n)) || '';   // sin otro a la vez, regresas a la rutina completa
}
// Volver una pantalla; regresa false si ya estás en la primera (o entrenando)
function diaAtras() {
  const p = DIA.paso, r = rutinaHoy();
  if (p === 'entrenar' && r && r.ver) { diaSalir(); return true; }
  if (p === 'elegir') { irPaso(DIA.vuelve || 'rutina'); return true; }
  if (p === 'rutina') { DIA.tipo = r ? r.tipo : DIA.tipo; DIA.zonas = r ? r.zonas : []; const deInicio = r && r.origen === 'plan'; irPaso(deInicio ? 'tipo' : 'musculo'); return true; }
  if (p === 'musculo' || p === 'cardio') { irPaso('tipo'); return true; }
  return false;
}
