// «¿Qué vamos a entrenar hoy?»: cada día eliges qué toca, qué músculo o qué rutina, y entrenas con uno o varios ejercicios en pestañas.
// Vive dentro de Entrenar cuando el ajuste flujoDia está prendido (pintarEntrenar pasa por aquí). Las series, el peso y el guardado son los de siempre.
// (Parte de la app: se carga después de bienvenida.js; ver el orden en index.html)

const flujoDia = () => !!DATA && ajuste('flujoDia', enLocal());
// La rutina de hoy: { tipo, zonas: [músculos elegidos], origen, cal: [{ id, t, d, min, ok }], ej: [nombres], act: [los que haces a la vez], ver: 'cal' o un nombre, empezada, meta }
const rutinaHoy = () => LS.get('gym_rut_' + hoy(), null);
const guardarRutina = r => LS.set('gym_rut_' + hoy(), r);
/** @type {any} */
let DIA = { paso: '', tipo: '', zonas: [], k: '', filtro: '', q: '', eleg: [], edita: '' };   // dónde vas en las pantallas (no se guarda)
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
  if (DATA.local) return PLAN.sugerida(perfilDia(), tipo, z).ejercicios.map(x => PLAN.diaDe(PLAN.CATALOGO.find(e => e.ejercicio === x.ejercicio)) + ': ' + x.ejercicio);
  // Con hoja: los tuyos primero, hasta llenar una hora
  const l = [], de = g => ordenGrupo(g).flat().filter(e => trabajaZonas(e, z.flat()));
  const cand = tipo === 'Full' ? GRUPOS3.map(g => de(g).slice(0, 2)).flat() : de(tipo);
  cand.forEach(e => { if (l.length < 7 && !l.includes(e.name) && (l.length < 2 || l.concat([e.name]).reduce((a, n) => a + minEjercicio(n, true), 0) <= 52)) l.push(e.name); });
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
function nuevaRutina(tipo, ej, origen, zonas) {
  const antes = rutinaHoy(), cal = PLAN.calentamiento(perfilDia(), tipo).map(c => Object.assign({ ok: false }, c));
  // Si ya calentaste hoy (cambiaste de rutina a la mitad), no se repite
  if (antes) cal.forEach(c => { const v = antes.cal.find(x => x.id === c.id); if (v) c.ok = v.ok; });
  const r = { tipo: tipo, zonas: zonas || [], origen: origen, cal: cal, ej: ej, act: [], ver: 'cal', empezada: false, meta: Math.max(1, sugeridaDia(tipo, zonas || []).length) };
  guardarRutina(r); OPEN = ''; DIA.edita = '';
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
  const t = trabajoDe(state[ex.name]), u = ex.anterior.length ? 'última ' + resumenSets(ex.anterior) : 'primera vez';
  return t.length + ' × ' + ex.min + '–' + ex.max + (ex.sinPeso && ex.min >= 20 ? ' s' : '') + ', ' + u;
}
function filaEjercicio(n, i, r) {
  const ex = exDe(n), abre = DIA.edita === n;
  return html`<div class="dia-fila${abre ? ' abre' : ''}"><button class="cuerpo" ${r.empezada ? on('diaAbrir', n) : on('diaEditar', n)} aria-expanded="${abre ? 'true' : 'false'}">${musculoSvg([zonaDe(ex)])}<div class="txt"><b>${ex.ejercicio}</b><span>${detalleFila(ex)}</span></div></button><span class="min num">${Math.max(1, Math.round(minEjercicio(n)))} min</span><button class="dia-x" ${on('diaQuitar', n)} aria-label="Quitar ${ex.ejercicio}">✕</button>${
      abre ? html`<div class="mas"><button ${on('diaMover', n, -1)}${i ? '' : ' disabled'}>Subir</button><button ${on('diaMover', n, 1)}${i < r.ej.length - 1 ? '' : ' disabled'}>Bajar</button>${
        ex.media || ex.tecnica ? html`<button ${on('verTecnica', n)}>Ver técnica</button>` : ''}</div>` : ''}</div>`;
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
    html`${sigue ? html`<button class="dia-plan" ${on('diaVolver')}><span><b>Seguir con tu rutina de ${(r.nombre || TIPOS_DIA[r.tipo][0]).toLowerCase()}</b><small>${r.empezada ? av.pct + ' % hecho' : plural(r.ej.length, 'ejercicio', 'ejercicios') + ', sin empezar'}</small></span>${ICO_FLECHA}</button>` : pl ? html`<button class="dia-plan" ${on('diaPlan')}><span><b>${pl.hoy ? 'Tu plan de hoy' : 'Hoy descansas. Lo que sigue'}: ${pl.nombre}</b><small>${pl.ej.length} ejercicios, ${min} min</small></span>${ICO_FLECHA}</button>` : ''}`;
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
  const de = { sugerida: 'Sugerida para ' + obj, pasada: 'Lo que hiciste ese día', plan: 'De tu plan', nueva: 'Agrega los ejercicios que quieras' }[r.origen] || '';
  return html`${volverDia('Cambiar')}<h1 class="dia-t">${r.nombre || TIPOS_DIA[r.tipo][0]}</h1><p class="dia-s">${de}</p>${
    pas.length ? html`<div class="dia-chips" role="group" aria-label="Rutinas pasadas">${pas.map(d => html`<button class="${d.k === r.k ? 'on' : ''}" aria-pressed="${d.k === r.k ? 'true' : 'false'}" ${on('diaPasada', d.k)}>${diaCorto(d.k)}</button>`)}</div>` : ''}` +
    html`${r.cal.length ? html`<h2 class="dia-h2">Calentamiento<span class="num">${r.cal.reduce((a, c) => a + c.min, 0)} min</span></h2><div class="dia-lista">${r.ej.length ? r.cal.map((c, i) => filaCal(c, i, false))
      : html`<div class="dia-fila">${DIB('cal_' + r.cal[0].id)}<div class="txt"><b>${plural(r.cal.length, 'movimiento', 'movimientos')} para entrar en calor</b><span>Van antes de tus ejercicios</span></div></div>`}</div>` : ''}` +
    html`<h2 class="dia-h2">Ejercicios${r.ej.length ? html`<span class="num">${Math.round(r.ej.reduce((a, n) => a + minEjercicio(n), 0))} min</span>` : ''}</h2><div class="dia-lista">${r.ej.map((n, i) => filaEjercicio(n, i, r))}${filaMas(r.ej.length ? 'Agregar otro ejercicio' : 'Agregar ejercicio')}</div>` +
    html`<div class="dia-pie" id="diaPie">${crudo(pieDia(r))}</div>`;
}
/* ----- Lista para elegir ejercicios, por equipo ----- */
const sinAcento = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function listaElegir(r) {
  const z = zonasElegidas(r.tipo, r.zonas).flat(), q = sinAcento(DIA.q.trim()), mol = perfilDia().molestias || [], eq = perfilDia().equipo;
  const l = DATA.exercises.filter(e => !r.ej.includes(e.name) && !state[e.name].done && (q ? sinAcento(e.ejercicio + ' ' + e.musculo).includes(q) : delDia(e, r.tipo) && trabajaZonas(e, z)) && (!DIA.filtro || equipoDe(e) === DIA.filtro));
  const duele = e => (e.ev || []).filter(x => mol.includes(x)), tuyo = e => (e.anterior.length ? 2 : 0) + (e.bloque ? 1 : 0);
  l.sort((a, b) => (duele(a).length ? 1 : 0) - (duele(b).length ? 1 : 0) || tuyo(b) - tuyo(a));
  if (!l.length) return html`<p class="dia-vacio">No hay ejercicios con ese filtro.${DIA.filtro ? html` <button class="link" ${on('diaFiltro', '')}>Ver todos</button>` : ''}</p>`;
  return html`${l.map(e => { const si = DIA.eleg.includes(e.name), d = duele(e);
    return html`<button class="dia-fila sel${si ? ' on' : ''}" aria-pressed="${si ? 'true' : 'false'}" ${on('diaMarcarEj', e.name)}>${musculoSvg([zonaDe(e)])}<div class="txt"><b>${e.ejercicio}</b><span>${EQUIPO_TXT[equipoDe(e)]}${
      e.anterior.length ? ', última ' + resumenSets(e.anterior) : ''}${d.length ? html`<em>Carga ${d.map(x => PUNTOS_DOLOR[x][0].toLowerCase()).join(' y ')}</em>` : ''}</span></div><i class="dia-mk">${crudo(ICO.check)}</i></button>`; })}${eq === 'm' && !q ? html`<p class="dia-vacio">Marcaste que entrenas en casa: los de máquina y polea piden gimnasio.</p>` : ''}`;
}
function verElegir(r) {
  return html`${volverDia('Tu rutina')}<h1 class="dia-t">Agregar ejercicios</h1><input class="buscar" id="diaQ" type="search" placeholder="Buscar en todo el catálogo" value="${DIA.q}" ${ev('input', 'diaBuscar', VALOR)}>` +
    html`<div class="dia-chips">${EQUIPOS_DIA.map(x => html`<button class="${DIA.filtro === x[0] ? 'on' : ''}" aria-pressed="${DIA.filtro === x[0] ? 'true' : 'false'}" ${on('diaFiltro', x[0])}>${x[1]}</button>`)}</div><div class="dia-lista" id="diaLista">${listaElegir(r)}</div>` +
    html`<div class="dia-pie" id="diaPie2"><button class="btn block" ${on('diaAgregar')}${DIA.eleg.length ? '' : ' disabled'}>${DIA.eleg.length ? 'Agregar ' + plural(DIA.eleg.length, 'ejercicio', 'ejercicios') : 'Elige uno o varios'}</button></div>`;
}
/* ----- 4. Entrenando: pestañas arriba con lo que haces a la vez ----- */
function verEntrenando(r) {
  const ses = sesion(), calFalta = r.cal.some(c => !c.ok), pend = r.ej.filter(n => !cardDone(n) && !r.act.includes(n)), hechos = r.ej.filter(n => cardDone(n)), todo = r.ej.length > 0 && hechos.length === r.ej.length;
  const cuenta = n => { const t = trabajoDe(state[n]); return t.filter(s => s.ok).length + '/' + t.length; };
  // Con dos a la vez, se señala al que le toca (el que lleva menos series)
  const van = r.act.map(n => trabajoDe(state[n]).filter(s => s.ok).length), turno = r.act.length > 1 && Math.max.apply(null, van) > Math.min.apply(null, van) ? r.act[van.indexOf(Math.min.apply(null, van))] : '';
  let cuerpo = '';
  if (r.ver === 'cal') cuerpo = html`<div class="dia-lista">${r.cal.map((c, i) => filaCal(c, i, true))}</div><button class="link dia-saltar" ${on('diaSaltarCal')}>${calFalta ? 'Saltar al primer ejercicio' : 'Ir al primer ejercicio'}</button>`;
  else if (r.ver) {
    const abre = OPEN; OPEN = r.ver;
    cuerpo = html`${tarjetaEjercicio(exDe(r.ver))}${r.act.length > 1 ? html`<button class="link dia-saltar" ${on('diaSoltar', r.ver)}>Dejar ${exDe(r.ver).ejercicio} para después</button>` : ''}`;
    OPEN = abre;
  } else if (todo) cuerpo = html`<div class="dia-listo"><i>${crudo(ICO.check)}</i><h2>Terminaste tu rutina</h2><button class="btn block" ${on('terminarSesion')}>Ver mi resumen</button></div>`;
  return html`${sesionActiva() ? html`<div class="sesbar"><span class="dotlive"></span><div><b id="sesT">${minutos(Date.now() - ses.start)}</b><div class="fin">${plural(seriesSesion(), 'serie', 'series')}<span id="diaFin">${finDia(r)}</span></div></div><button class="btn" ${on('terminarSesion')}>Terminar</button></div>` : ''}` +
    html`<div class="dia-pest" role="tablist" aria-label="Lo que estás haciendo">${calFalta || r.ver === 'cal' ? html`<button role="tab" aria-selected="${r.ver === 'cal' ? 'true' : 'false'}" class="cal${r.ver === 'cal' ? ' on' : ''}" ${on('diaVer', 'cal')}><b>Calentamiento</b><small class="num">${r.cal.filter(c => c.ok).length}/${r.cal.length}</small></button>` : ''}${
      r.act.map(n => html`<button role="tab" aria-selected="${r.ver === n ? 'true' : 'false'}" class="${r.ver === n ? 'on' : ''}${n === turno && n !== r.ver ? ' turno' : ''}" ${on('diaVer', n)}><b>${exDe(n).ejercicio}</b><small class="num">${cuenta(n)}${n === turno ? ', te toca' : ''}</small></button>`)}${
      pend.length && r.act.length && r.act.length < MAX_A_LA_VEZ ? html`<button class="mas" ${on('diaOtro')} aria-label="Hacer otro ejercicio a la vez"><b>+</b><small>A la vez</small></button>` : ''}</div>${cuerpo}` +
    html`${pend.length || !todo || r.ej.length < r.meta ? html`<h2 class="dia-h2">${pend.length ? 'Después sigue' : 'Tu rutina'}</h2><div class="dia-lista">${pend.map((n, i) => filaEjercicio(n, i, r))}${filaMas('Agregar otro ejercicio')}</div>` : html`<div class="dia-lista">${filaMas('Agregar otro ejercicio')}</div>`}` +
    html`${hechos.length ? html`<h2 class="dia-h2">Hechos</h2>${hechos.map(n => tarjetaEjercicio(exDe(n)))}` : ''}<button class="link dia-saltar" ${on('diaOtraRutina')}>Entrenar otra cosa</button><div class="dia-pie fina" id="diaPie">${crudo(pieDia(r))}</div>`;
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
  if (r.empezada && OPEN && exDe(OPEN) && !cardDone(OPEN) && OPEN !== r.ver) { if (!r.ej.includes(OPEN)) r.ej.push(OPEN); ponerEnPestana(r, OPEN); }
  if (r.empezada && r.ver !== 'cal' && !r.act.includes(r.ver)) {
    r.ver = r.act[0] || r.ej.find(n => !cardDone(n)) || '';
    if (r.ver && !r.act.includes(r.ver)) { r.act.push(r.ver); series_calienta(r.ver); }
  }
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
function ponerEnPestana(r, n) {
  if (!r.act.includes(n)) {
    const i = r.act.indexOf(r.ver), vacia = i >= 0 && !state[r.ver].sets.some(s => s.ok) && r.act.length === 1;
    if (vacia) r.act[i] = n;   // el que estaba ni empezó: se cambia por este
    else if (r.act.length >= MAX_A_LA_VEZ) { toast('Ya llevas ' + MAX_A_LA_VEZ + ' a la vez. Termina uno para abrir otro'); return false; }
    else r.act.push(n);
    series_calienta(n);
  }
  r.ver = n; return true;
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
    const p = DIA.paso, fin = p === 'entrenar' && sesion().ended && !r.act.some(n => state[n].sets.some(s => s.ok));
    document.body.dataset.rut = p === 'cardio' ? 'Trote' : GRUPO || ''; document.body.dataset.dia = p;
    const h = avisoErrores() + (p === 'tipo' ? verTipos() + pendientesHoy(false, false) + pieFecha() : p === 'musculo' ? verMusculos() : p === 'cardio' ? volverDia('Qué entrenar') + vistaTrote() : p === 'elegir' ? verElegir(r) : p === 'rutina' ? verRutina(r) : fin ? verFinDia(r) : verEntrenando(r));
    ponerEntrenar(h, 0);
    ANIM_ABRE = ANIM_SET = ANIM_IA = null;
  } finally { PINTANDO_DIA = false; }
}
function irPaso(p) { DIA.paso = p; DIA.edita = ''; ANCLA = null; cerrarBuscarDia(); pintarEntrenar(); window.scrollTo(0, 0); }
function cerrarBuscarDia() { DIA.q = ''; DIA.eleg = []; DIA.filtro = ''; }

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
  conRutina(x => { x.ej.splice(i, 1); x.act = x.act.filter(y => y !== n); });
  toast(exDe(n).ejercicio + ': fuera de la rutina', '', { txt: 'Deshacer', fn: () => conRutina(x => { if (!x.ej.includes(n)) x.ej.splice(i, 0, n); }) });
}
function diaQuitarCal(i) { const c = rutinaHoy().cal[i]; conRutina(r => { r.cal.splice(i, 1); }); toast(c.t + ': fuera', '', { txt: 'Deshacer', fn: () => conRutina(r => { r.cal.splice(i, 0, c); }) }); }
function diaElegir() { const r = rutinaHoy(); DIA.vuelve = r && r.empezada ? 'entrenar' : 'rutina'; hap('tecla'); irPaso('elegir'); }
function diaFiltro(f) { DIA.filtro = f; pintarEntrenar(); }
// Mientras escribes solo cambia la lista (si se redibuja la casilla, el teclado de Google repite letras)
function diaBuscar(v) { DIA.q = v; $('diaLista').innerHTML = html`${listaElegir(rutinaHoy())}`; }
function diaMarcarEj(n) { DIA.eleg = DIA.eleg.includes(n) ? DIA.eleg.filter(x => x !== n) : DIA.eleg.concat([n]); hap('tecla'); pintarEntrenar(); }
function diaAgregar() { const l = DIA.eleg.slice(), v = DIA.vuelve || 'rutina', r = rutinaHoy(); r.ej = r.ej.concat(l.filter(n => !r.ej.includes(n))); guardarRutina(r); hap('ok'); irPaso(v); }
function diaEmpezar() {
  const r = rutinaHoy(); r.empezada = true; r.ver = r.cal.some(c => !c.ok) ? 'cal' : '';
  guardarRutina(r); desbloquearAudio(); iniciarSesion(); hap('serie'); irPaso('entrenar');
}
function diaVer(n) { conRutina(r => { r.ver = n; OPEN = n === 'cal' ? '' : n; }); hap('tecla'); }
function diaAbrir(n) { const r = rutinaHoy(); if (!ponerEnPestana(r, n)) return; OPEN = n; guardarRutina(r); hap('tecla'); ANCLA = null; pintarEntrenar(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function diaCalentar(i) {
  const r = rutinaHoy(); r.cal[i].ok = !r.cal[i].ok; hap(r.cal[i].ok ? 'serie' : 'tecla'); iniciarSesion();
  const listo = r.cal.every(c => c.ok); if (listo) r.ver = '';
  guardarRutina(r); ANCLA = null; pintarEntrenar(); if (listo) { toast('Calentamiento listo. Vamos con las series'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
}
function diaSaltarCal() { conRutina(r => { r.ver = ''; OPEN = ''; }); }
function diaOtro() {
  const r = rutinaHoy(), pend = r.ej.filter(n => !cardDone(n) && !r.act.includes(n));
  $('sheet').innerHTML = html`<div class="t2">¿Cuál haces a la vez?</div><p class="muted" style="margin:4px 0 10px">Se abre en otra pestaña. Haces una serie de cada uno y el descanso llega al completar la vuelta.</p>` +
    html`<div class="dia-lista">${pend.map(n => html`<button class="dia-fila sel" ${on('diaSumar', n)}>${musculoSvg([zonaDe(exDe(n))])}<div class="txt"><b>${exDe(n).ejercicio}</b><span>${detalleFila(exDe(n))}</span></div></button>`)}</div><div class="acts"><button class="btn ghost" ${on('cerrarModal')}>Cancelar</button></div>`;
  abrirModal();
}
function diaSumar(n) {
  cerrarModal();
  conRutina(r => { if (!r.ej.includes(n)) r.ej.push(n); if (!r.act.includes(n) && r.act.length < MAX_A_LA_VEZ) { r.act.push(n); series_calienta(n); } r.ver = n; OPEN = n; });
  hap('ok');
}
function diaSoltar(n) { conRutina(r => { r.act = r.act.filter(x => x !== n); r.ver = r.act[0] || ''; OPEN = r.ver; }); }
// Cambiaste un ejercicio por otro (máquina ocupada, otro equipo): toma su lugar; si ya llevaba series, se quedan los dos
function diaCambiar(de, a) {
  const r = flujoDia() && !FECHA ? rutinaHoy() : null;
  if (!r || !r.ej.includes(de) || de === a) return;
  const llevaba = state[de] && state[de].sets.some(s => s.ok), i = r.ej.indexOf(de);
  r.ej = r.ej.filter(n => n !== a); r.ej.splice(llevaba ? i + 1 : i, llevaba ? 0 : 1, a);
  r.act = llevaba ? r.act : r.act.map(n => n === de ? a : n); if (r.ver === de) r.ver = r.act.includes(a) ? a : r.ver;
  guardarRutina(r);
}
function diaVolver() { DIA.paso = ''; hap('tecla'); pintarEntrenar(); window.scrollTo(0, 0); }
function diaSeguir() { iniciarSesion(); DIA.paso = 'entrenar'; pintarEntrenar(); }
// La rutina de hoy no se borra hasta que armas otra: si te arrepientes, «Seguir con tu rutina» te regresa
function diaOtraRutina() { OPEN = ''; irPaso('tipo'); }
// El siguiente ejercicio de tu rutina (lo usa guardar(), en series.js)
function siguienteDia(actual) {
  const r = rutinaHoy();
  if (!r || !r.empezada) return '';
  if (!actual) return r.ver === 'cal' || !r.ver || cardDone(r.ver) ? '' : r.ver;   // solo se volvió a pintar: se queda en la pestaña donde ibas
  return r.act.find(n => n !== actual && !cardDone(n)) || r.ej.find(n => n !== actual && !cardDone(n)) || '';
}
// Volver una pantalla; regresa false si ya estás en la primera (o entrenando)
function diaAtras() {
  const p = DIA.paso, r = rutinaHoy();
  if (p === 'elegir') { irPaso(DIA.vuelve || 'rutina'); return true; }
  if (p === 'rutina') { DIA.tipo = r ? r.tipo : DIA.tipo; DIA.zonas = r ? r.zonas : []; const deInicio = r && r.origen === 'plan'; irPaso(deInicio ? 'tipo' : 'musculo'); return true; }
  if (p === 'musculo' || p === 'cardio') { irPaso('tipo'); return true; }
  return false;
}
