// Entrenar: pareja, pantalla de hoy, peso y cintura, tarjeta del ejercicio, foto de tu máquina, animación y técnica
// (Parte de la app: se carga después de app.js; ver el orden en index.html)

/* ----- Entrenamiento en pareja: registras a tu compañero en tu celular y se guarda en SU hoja ----- */
let PAR = null;          // { nombre, key, data, exs } cuando el modo pareja está activo hoy
const QUIEN = {};        // pestaña visible por ejercicio: 'yo' | 'par'
const esPar = n => typeof n === 'string' && n.indexOf('P|') === 0;
const baseDe = n => esPar(n) ? n.slice(2) : n;
const claveDe = n => esPar(n) && PAR ? PAR.key : KEY;
const quienDe = n => esPar(n) && PAR ? PAR.nombre + ': ' : '';
function parOn() { return !!(PAR && PAR.exs && !FECHA); }
function parejaDisponible() { return DATA && DATA.pareja && DATA.pareja.length ? DATA.pareja[0] : null; }
function parejaHoy() { const c = LS.get('gym_pareja', null); return c && c.dia === hoy() ? c : null; }
function estadoDe(ex, clave, fresh, pend, w, viejo, dia) {
  const real = baseDe(ex.name);
  let done = !FECHA && fresh && ex.done, id = !FECHA && fresh ? (ex.uid || '') : '';
  pend.forEach(op => {
    if ((op.k || KEY) !== clave) return;
    if (op.action === 'saveExercise' && op.args[0].name === real && op.args[0].day === dia) { done = true; id = op.args[0].uid; }
    if (op.action === 'undoById' && op.args[0] === id) { done = false; id = ''; }
  });
  const prev = viejo[ex.name];
  const U = unidadPref();
  if (prev && prev.dia === dia && prev.edited && !prev.done && !done) return estadoEn(ex, prev, U);
  const g = w[ex.name];
  const st = g && !done ? estadoEn(ex, { unit: g.unit, sets: g.sets, rir: g.rir || '', notas: g.notas || '', uid: '', done: false, edited: true }, U) : nuevoEstado(ex, done, id);
  st.dia = dia;
  return st;
}
function construirEstadosPar(viejo) {
  if (!PAR || !PAR.exs) return;
  const pend = cola(), w = wip(), dia = diaReg(), fresh = PAR.data.todayKey === hoy();
  Object.keys(PAR.exs).forEach(k => { state[k] = estadoDe(PAR.exs[k], PAR.key, fresh, pend, w, viejo || state, dia); });
}
function prepararPar() {
  aplicarProgresion(PAR.data.exercises, PAR.data.ultimoPeso);
  PAR.exs = {};
  PAR.data.exercises.forEach(e => { PAR.exs['P|' + e.name] = Object.assign({}, e, { name: 'P|' + e.name }); });
  construirEstadosPar(state);
}
// Con qué se identifica a tu compañero: su clave (script anterior) o "para:nombre" (script 7.6, que ya no manda claves)
const idPar = p => p.key || 'para:' + p.nombre;
async function cargarPareja() {
  const cfg = parejaHoy(), p = parejaDisponible();
  if (!cfg || !p) { PAR = null; return; }
  if (!PAR || PAR.key !== idPar(p)) {
    PAR = { nombre: p.nombre, key: idPar(p), data: LS.get('gym_par_' + idPar(p), null), exs: null };
    if (PAR.data) prepararPar();
  }
  if (PAR.cargando) return;
  PAR.cargando = true;
  try {
    const d = await apiGet('data', idPar(p));
    if (!PAR || PAR.key !== idPar(p)) return;
    PAR.data = d; LS.set('gym_par_' + idPar(p), d); prepararPar();
  } catch (e) { if (PAR && !PAR.data) toast('No pude cargar los datos de ' + p.nombre + '; revisa la señal'); }
  if (PAR) PAR.cargando = false;
  if (TAB === 'Entrenar') pintarEntrenar();
}
function alternarPareja() {
  const p = parejaDisponible();
  if (!p) return;
  if (parejaHoy()) {
    guardarPendientes();
    LS.del('gym_pareja'); PAR = null;
    Object.keys(state).filter(esPar).forEach(k => delete state[k]);
    toast('Modo pareja apagado');
  } else {
    LS.set('gym_pareja', { key: idPar(p), dia: hoy() });
    toast('Entrenando con ' + p.nombre + ': cada ejercicio tiene su pestaña');
    cargarPareja();
  }
  pintarEntrenar();
}
// Un ejercicio en pareja pasa a "Completados" cuando los dos terminaron (o uno terminó y el otro ni lo empezó)
// "Cambiar solo para Aaron": cada día guarda qué ejercicio hace él en la tarjeta de cada uno de los tuyos
function mapaPar() { return LS.get('gym_parmap_' + hoy(), {}); }
function guardarMapaPar(m) { LS.set('gym_parmap_' + hoy(), m); }
function parKey(base) { const m = mapaPar(); return 'P|' + (m[base] || base); }
// La tarjeta donde vive un registro del compañero (puede estar en otro ejercicio si se cambió solo para él)
function baseVista(name) {
  if (!esPar(name)) return name;
  const real = baseDe(name), m = mapaPar(), ks = Object.keys(m).filter(k => m[k] === real && exDe(k));
  return ks.find(k => exDe(k).group === GRUPO) || ks[0] || real;
}
function quitarMapa(base) { const m = mapaPar(); delete m[base]; guardarMapaPar(m); ANIM_ABRE = base; pintarEntrenar(); }
// En pareja cada quien es independiente: la tarjeta pasa a "Completados" solo cuando cada uno terminó
// o se marcó que hoy no lo hace (no se asume que el otro lo hará o no).
function saltosPar() { return LS.get('gym_parskip_' + hoy(), {}); }
function saltado(base, lado) {
  const m = saltosPar()[base] || {};
  if (m[lado] !== undefined) return !!m[lado];            // lo que elegiste hoy manda
  const a = asignadoDe(base);                              // si no, lo que dice el Catálogo (columna U)
  if (!a || !PAR) return false;
  return !mismoNombre(a, lado === 'par' ? PAR.nombre : DATA.nombre);
}
function saltarLado(base, lado) {
  const ahora = !saltado(base, lado), a = asignadoDe(base);
  const m = saltosPar(); m[base] = Object.assign({}, m[base]); m[base][lado] = ahora; LS.set('gym_parskip_' + hoy(), m);
  hap('tecla');
  // Si se repite, que no tengas que marcarlo cada vez: ofrece guardarlo como regla del ejercicio
  const otro = lado === 'yo' ? PAR.nombre : DATA.nombre, nom = (exDe(base) || {}).ejercicio || '';
  if (ahora && !a) toast((lado === 'yo' ? 'Hoy no lo haces' : PAR.nombre + ' no lo hace hoy'), '', { txt: '¿Siempre solo ' + otro + '?', fn: () => fijarAsignado(base, otro) });
  else if (!ahora && a) toast((lado === 'yo' ? 'Hoy sí lo haces' : PAR.nombre + ' sí lo hace hoy'), '', { txt: '¿Siempre los dos?', fn: () => fijarAsignado(base, 'Ambos') });
  if (m[base][lado] && OPEN === base) OPEN = siguiente(GRUPO, base);
  conTransicion(pintarEntrenar);
}
function ladoListo(base, lado) { const st = state[lado === 'par' ? parKey(base) : base]; return !st || st.done || saltado(base, lado); }
function cardDone(base) {
  const yo = state[base], pa = parOn() ? state[parKey(base)] : null;
  if (!pa) return yo.done;
  return ladoListo(base, 'yo') && ladoListo(base, 'par');
}
// Pestaña que se ve al abrir: la que elegiste; si no, la de quien todavía tiene series por hacer
function ladoVisible(base) {
  if (QUIEN[base]) return QUIEN[base];
  return ladoListo(base, 'yo') && !ladoListo(base, 'par') ? 'par' : 'yo';
}
function verLado(base, lado) { QUIEN[base] = lado; ANIM_ABRE = base; hap('tecla'); pintarEntrenar(); }
// Sugerencia al empezar cada ejercicio (subir, bajar o mantener, con números). El script 7.4 ya la manda calculada
// con la misma función (motor.js → progresionInicio); con un script anterior, la calcula la app con tu última sesión.
// Un solo motor: si la hoja trae el mismo motor (misma huella que motor.js) se usa lo que calculó; si no, lo calcula la app
const motorAlDia = () => !!DATA.motorFirma && DATA.motorFirma === MOTOR.firmaProgresion();
const rirDeRpe = rpe => vacio(rpe) ? null : Number(rpe) >= 9.5 ? 0 : Number(rpe) <= 7 ? 3 : 1.5;
function aplicarProgresion(lista, corpKg) {
  if (DATA.descargaCarrera) return;
  const alDia = scriptAlDia() && motorAlDia();
  (lista || []).forEach(ex => {
    if (alDia && !ex.girado) return;   // girado: tú dijiste que el peso ayuda (o que no) y la hoja lo calculó al revés
    if (!ex.done) progresar(ex, corpKg);
  });
}
// La sugerencia de un ejercicio a partir de su última vez (ex.anterior)
function progresar(ex, corpKg) {
  const t = (ex.anterior || []).filter(a => a.t !== 'C' && a.t !== 'D' && Number(a.r) > 0);
  if (!t.length) return;
  const series = t.map((a, i) => ({ w: Number(a.w) || 0, r: Number(a.r),
    rir: a.rpe !== undefined ? rirDeRpe(a.rpe) : (i === t.length - 1 && ex.rirUlt !== undefined ? ex.rirUlt : null) }));
  const pr = MOTOR.progresionInicio({ series: series, min: ex.min, max: ex.max, paso: ex.paso || ex.step, unidad: ex.unit, mult: ex.mult,
    barra: ex.barra, inc: ex.inc, modalidad: ex.modalidad, sinPeso: ex.sinPeso, corpKg: corpKg, nSeries: (ex.sets || []).filter(s => s.t !== 'C').length });
  ex.prog = { accion: pr.accion, peso: pr.peso, reps: pr.reps };
  ex.up = pr.accion === 'subir'; ex.hint = pr.mensaje;
  ex.sets = (ex.sets || []).filter(s => s.t === 'C').concat(pr.objetivo.map(o => ({ w: o.w, r: o.r, t: 'T' })));
}
function nuevoEstado(ex, done, id) {
  const st = estadoEn(ex, { unit: ex.unit, sets: ex.sets.map(s => ({ w: s.w, r: s.r, t: s.t || 'T', ok: false })), rir: '', notas: '',
               uid: id, done: done, edited: false }, unidadPref());
  if (!done && !FECHA && !esPar(ex.name) && descargaActiva()) aplicarDescarga(ex, st);
  return st;
}
function superserie() { const s = LS.get('gym_super_' + diaReg(), null); return s && s.length === 2 ? s : null; }
function companero(name) { const s = superserie(); return s && s.includes(name) ? s.find(x => x !== name) : null; }

let DIA_PINTADO = null;
function revisarDia() { if (DATA && DIA_PINTADO && DIA_PINTADO !== hoy()) { pintarTodo(); return true; } return false; }
function pintarTodo() {
  DIA_PINTADO = hoy();
  GRUPOS3 = DATA.grupos && DATA.grupos.length ? DATA.grupos : PPL;
  const pend = cola(), w = wip(), viejo = state, dia = diaReg();
  conMaquinas(DATA);   // antes que nada: los que tienen varias máquinas se ven desde la que toca
  aplicarProgresion(DATA.exercises, DATA.ultimoPeso);
  state = {};
  DATA.exercises.forEach(ex => { state[ex.name] = estadoDe(ex, KEY, fresco(), pend, w, viejo, dia); });
  if (parejaHoy() && parejaDisponible()) { if (PAR && PAR.exs) construirEstadosPar(viejo); if (!PAR || !PAR.cargando) cargarPareja(); }
  else PAR = null;
  // Grupo del día: al abrir, al cambiar de día o cuando llegan datos nuevos, salvo que hoy hayas elegido otro a mano
  if (!FECHA) {
    if (GRUPO_DIA !== hoy()) { GRUPO_MANUAL = false; GRUPO_DIA = hoy(); }
    const gHoy = grupoDeHoy();
    if (!GRUPO || (!GRUPO_MANUAL && GRUPO !== gHoy)) { GRUPO = gHoy; OPEN = null; }
  } else if (!GRUPO) GRUPO = DATA.sugGrupo;
  if (OPEN === null || (OPEN && !exDe(OPEN))) OPEN = siguiente(GRUPO, '');
  if (COMIDA_DIA && COMIDA_DIA !== sumarDias(hoy(), -1) && COMIDA_DIA !== HIST.dia) COMIDA_DIA = null;   // pasó la medianoche
  usarProt(diaComida());
  asegurarTabReloj();
  if (garminListo()) { importarTrotesReloj(); mandarSaludReloj(); programarAvisosReloj(); setTimeout(() => garminActualizar(false), 1500); }   // tus carreras del reloj llegan solas a Trote
  document.title = 'Gym' + (DATA.nombre ? ' ' + DATA.nombre : '');
  pintarFecha();
  $('loading').classList.add('hide'); $('setup').classList.add('hide'); $('app').classList.remove('hide'); $('nav').classList.remove('hide');
  pintarTab(); pintarSync();
  programarAvisoProt(); actualizarWidgets();
}
// Lo que te toca hoy: lo que ya empezaste hoy; si los datos son de otro día, el siguiente de la rotación
function grupoDeHoy() {
  const rd = flujoDia() ? rutinaHoy() : null;   // lo que elegiste en «¿Qué vamos a entrenar hoy?»
  if (rd && GRUPOS3.concat(['Core']).includes(rd.tipo)) return rd.tipo;
  const yaHoy = sesion().log.map(l => l.name.split(':')[0]).filter(g => GRUPOS3.includes(g)).pop();
  if (yaHoy) return yaHoy;
  if (DATA.todayKey === hoy() || !GRUPOS3.includes(DATA.ultimoGrupo)) return DATA.sugGrupo;
  return DATA.ultimoGrupoFecha === hoy() ? DATA.ultimoGrupo : GRUPOS3[(GRUPOS3.indexOf(DATA.ultimoGrupo) + 1) % GRUPOS3.length];
}
// Lo que comiste un día: primero lo guardado en el celular, luego lo que tiene la hoja
// La lista de comida en pantalla y de qué día es (si la app se quedó abierta de noche, se recarga antes de tocarla)
let PROT_DIA = null;
function usarProt(dia) { prot = cargarProt(dia); PROT_DIA = dia; }
function asegurarProt() { if (PROT_DIA !== diaComida()) usarProt(diaComida()); }
function cargarProt(dia) {
  const local = LS.get('gym_prot_' + dia, null);
  if (local) return local;
  // Script 7.7: cada cosa con sus macros (pestaña Comidas); si no, solo la proteína del detalle de Peso diario
  const conMacros = DATA && DATA.comidasDias ? listaDesdeHoja(dia) : null;
  if (conMacros) return conMacros;
  const desdeHoja = dia === hoy() ? (fresco() ? DATA.protHoy : null) : (DATA.protAyer && DATA.protAyer.k === dia ? DATA.protAyer : null);
  return desdeHoja && desdeHoja.detalle ? desdeHoja.detalle.split(', ').filter(k => FOODS.some(f => f.k === k) || RE_PROPIO.test(k)) : [];
}
// Lo que registras puede ser un botón fijo (FOODS) o algo propio guardado como "Tacos de asada (27 g)"
const RE_PROPIO = /^(.+) \((\d+(?:\.\d+)?) g\)$/;
// Y desde la v8.2, '#id' = un registro con todos sus macros y '@receta' = una de tus recetas (comida.js)
function gDe(k) { const n = gDeNut(k); if (n !== null) return n; const f = FOODS.find(x => x.k === k); if (f) return f.g; const m = RE_PROPIO.exec(k); return m ? Number(m[2]) : 0; }
function tDe(k) { const n = tDeNut(k); if (n !== null) return n; const f = FOODS.find(x => x.k === k); if (f) return f.t; const m = RE_PROPIO.exec(k); return m ? m[1] + ' · ' + m[2] + ' g' : k; }
const clavePropia = (t, g) => String(t).replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) + ' (' + Math.round(g) + ' g)';
// Tus recetas como botones (widget y día típico): '@licuado' se vuelve registro con lo que lleve tu receta ese día
function recetasComoBotones() { return seguroNut(() => nutCfg().recetas.map(r => ({ k: '@' + r.id, t: r.n, g: Math.round((totReceta(r.id) || { p: 0 }).p), rec: true })), 'recetas') || []; }
// Mis comidas: las que guardaste con ⭐ (se guardan en tu configuración, no en el código)
function misComidas() { return (DATA.comidas || []).map(c => ({ k: clavePropia(c.t, c.g), t: c.t, g: c.g, fav: true })); }
function pesoDe(dia) {
  const local = LS.get('gym_peso_' + dia, null);
  return local !== null ? local : (dia === hoy() && fresco() ? DATA.pesoHoy : null);
}
function pintarFecha() {
  const p = pesoDe(hoy());
  const dia = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const toca = (DATA.dias || [1, 2, 3, 4, 5]).includes(new Date().getDay()) ? '' : DATA.planHoy ? 'Descanso en tu plan' : 'Descansas (próximo: ' + DATA.sugGrupo + ')', abajo = [toca, fresco() ? '' : toca ? 'sin conexión' : 'Sin conexión'].filter(x => x).join(', ');
  $('fecha').innerHTML = html`<b>${dia.charAt(0).toUpperCase() + dia.slice(1)}</b>${abajo ? html`<span>${abajo}</span>` : ''}${
    p !== null ? html`<button class="link pesohdr" ${on('corregirPesoHoy', p)} aria-label="Corregir peso de hoy">${p} kg</button>` : ''}`;
}

function verTab(t) {
  if (t !== 'Comida' && COMIDA_DIA) { COMIDA_DIA = null; usarProt(hoy()); }
  TAB = t; ANCLA = null;
  document.body.dataset.tab = t;
  ['Entrenar', 'Comida', 'Progreso', 'Musculos', 'Reloj'].forEach(x => {
    if (!$('v' + x)) return;
    $('v' + x).classList.toggle('hide', x !== t);
    $('n' + x).classList.toggle('on', x === t);
  });
  window.scrollTo(0, 0);
  if (!LS.get('gym_rest', null)) ocultarRest();
  pintarTab();
  if (t === 'Progreso') enviar().then(refrescar);
}
function pintarTab() {
  if (TAB === 'Entrenar') pintarEntrenar();
  else if (TAB === 'Comida') pintarComida();
  else if (TAB === 'Musculos') pintarMusculos();
  else if (TAB === 'Reloj') { if ($('vReloj')) pintarReloj(); else verTab('Entrenar'); }
  else pintarProgreso();
}

/* ===================== ENTRENAR ===================== */
/* ----- v11.4 Tus ejercicios arriba (antes iba el bloque A/B del catálogo y tus ejercicios quedaban hasta abajo) ----- */
const VENTANA_MIS = 56;   // 8 semanas
// Cuántas veces hiciste un ejercicio en las últimas 8 semanas y hace cuántos días fue la última vez
function usoEjercicio(e) {
  const dias = (e.hist || []).map(x => diasDesdeDM(x.d)).filter(d => d !== null && d <= VENTANA_MIS);
  const ult = e.anterior && e.anterior.length ? diasDesdeDM(e.lastWhen) : null;
  if (!dias.length && ult !== null && ult <= VENTANA_MIS) dias.push(ult);
  return { n: dias.length, ult: dias.length ? Math.min.apply(null, dias) : 999 };
}
const misGuardados = () => LS.get('gym_mis', {});
// Tus ejercicios de un grupo: primero los que tú acomodaste (en tu orden); luego los que has hecho y no quitaste,
// los más frecuentes arriba (si empatan, el más reciente). Sin historial: lo recomendado del plan, como antes
function misEjercicios(g) {
  const cfg = misGuardados()[g] || {}, quitados = cfg.quitados || [];
  const del = DATA.exercises.filter(e => e.group === g);
  const fijos = (cfg.orden || []).map(n => del.find(e => e.name === n)).filter(Boolean);
  const auto = del.filter(e => !fijos.includes(e) && !quitados.includes(e.name)).map(e => ({ e: e, u: usoEjercicio(e) })).filter(x => x.u.n > 0)
    .sort((a, b) => b.u.n - a.u.n || a.u.ult - b.u.ult).map(x => x.e);
  const mis = fijos.concat(auto);
  if (mis.length || cfg.orden) return mis;
  if (g === 'Core') return del;
  return del.filter(e => e.bloque === DATA.bloquePara[g]);
}
// Sugerencias para agregar (en el editor salen primero, con el porqué)
const SUGERIDOS = {
  Pull: { 'Pájaros en máquina': 'Hombro posterior: la más estable para ir subiendo de peso', 'Face pull': 'Hombro posterior y manguito: cuida el hombro con tanto press' },
  Legs: { 'Extensión de cuádriceps': 'Rodilla y tendón rotuliano: protege al correr', 'Sentadilla búlgara (Smith o mancuernas)': 'Una pierna a la vez, como al correr',
    'Step-up al cajón': 'Unilateral: empuje de una pierna', 'Zancada inversa': 'Unilateral y suave con la rodilla', 'Elevación de pantorrilla a una pierna': 'Aquiles y empuje al correr',
    'Elevación de pantorrilla sentado': 'Sóleo: el músculo que más trabaja al correr', 'Curl nórdico': 'Femoral: previene desgarres al correr' },
  Push: { 'Fondos en paralelas': 'Ya puedes sin ayuda: series a tu máximo' },
  Core: { 'Plancha lateral': 'Cadera estable al correr', 'Pallof press': 'Que el tronco no gire al correr', 'Dead bug': 'Control de la zona media' }
};
// Cuántos ejercicios sueles hacer en una sesión de ese grupo (últimas 8 semanas); 6 si aún no hay historial
function porSesion(g) {
  const dias = {};
  DATA.exercises.filter(e => e.group === g).forEach(e => (e.hist || []).forEach(x => { const d = diasDesdeDM(x.d); if (d !== null && d <= VENTANA_MIS) dias[d] = (dias[d] || 0) + 1; }));
  const v = Object.values(dias);
  return v.length >= 2 ? Math.max(3, Math.round(v.reduce((a, b) => a + b, 0) / v.length)) : 6;
}
let MIS_EDIT = null;   // { g, orden: [names], quitados: [names] } mientras editas
function editarMis(g) {
  g = g || GRUPO;
  const cfg = misGuardados()[g] || {};
  MIS_EDIT = { g: g, orden: misEjercicios(g).map(e => e.name), quitados: (cfg.quitados || []).slice() };
  pintarEditorMis(); abrirModal();
}
function pintarEditorMis() {
  const m = MIS_EDIT, del = DATA.exercises.filter(e => e.group === m.g), sug = SUGERIDOS[m.g] || {};
  const usoTxt = e => { const u = usoEjercicio(e); return u.n ? u.n + (u.n === 1 ? ' vez' : ' veces') + ' en 8 semanas' : e.anterior && e.anterior.length ? 'última: ' + e.lastWhen : 'nuevo para ti'; };
  const fuera = del.filter(e => !m.orden.includes(e.name)).sort((a, b) => (sug[b.ejercicio] ? 1 : 0) - (sug[a.ejercicio] ? 1 : 0));
  let h = html`<div class="row between"><div class="t2">Tus ejercicios de ${m.g}</div><button class="btn ghost sm" ${on('cerrarModal')}>✕</button></div>` +
    html`<div class="muted" style="margin:4px 0 10px">Así salen arriba en Entrenar. Muévelos con las flechas, quita los que ya no haces y agrega los nuevos. Lo demás queda en «Más ejercicios».</div>`;
  h += m.orden.length ? html`<div class="mis-l">${m.orden.map((n, i) => { const e = del.find(x => x.name === n); return crudo(html`<div class="mis-f"><span class="num mis-n">${i + 1}</span>` +
      html`<div class="mis-t"><b>${e.ejercicio}</b><small>${e.musculo || ''} · ${usoTxt(e)}</small></div>` +
      html`<button class="mis-b" ${on('moverMis', i, -1)}${i === 0 ? ' disabled' : ''} aria-label="Subir">↑</button><button class="mis-b" ${on('moverMis', i, 1)}${i === m.orden.length - 1 ? ' disabled' : ''} aria-label="Bajar">↓</button>` +
      html`<button class="mis-b quitar" ${on('quitarMis', i)} aria-label="Quitar de tus ejercicios">✕</button></div>`); })}</div>`
    : html`<div class="tip">Tu lista está vacía: agrega abajo los que haces.</div>`;
  h += html`<h3 class="mis-h">Agregar</h3><div class="mis-l">${fuera.map(e => crudo(html`<button class="mis-f mis-add" ${on('agregarMis', e.name)}><span class="mis-mas">+</span>` +
    html`<div class="mis-t"><b>${e.ejercicio}</b><small>${sug[e.ejercicio] ? html`<em class="mis-sug">Sugerido</em> ${sug[e.ejercicio]}` : (e.musculo || '') + ' · ' + usoTxt(e)}</small></div></button>`))}</div>`;
  h += html`<div class="mis-pie"><button class="btn" ${on('guardarMis')}>Guardar</button><button class="link" ${on('misAutomatico')}>Volver al orden automático</button></div>`;
  $('sheet').innerHTML = h;
}
function moverMis(i, d) {
  const o = MIS_EDIT.orden, j = i + d;
  if (j < 0 || j >= o.length) return;
  const t = o[i]; o[i] = o[j]; o[j] = t; hap('tecla'); pintarEditorMis();
}
function quitarMis(i) { const n = MIS_EDIT.orden.splice(i, 1)[0]; if (n && !MIS_EDIT.quitados.includes(n)) MIS_EDIT.quitados.push(n); hap('tecla'); pintarEditorMis(); }
function agregarMis(name) {
  if (!MIS_EDIT.orden.includes(name)) MIS_EDIT.orden.push(name);
  MIS_EDIT.quitados = MIS_EDIT.quitados.filter(n => n !== name); hap('tecla'); pintarEditorMis();
}
function guardarMis() {
  const all = misGuardados(), g = MIS_EDIT.g;
  all[g] = { orden: MIS_EDIT.orden.slice(), quitados: MIS_EDIT.quitados.slice() };
  LS.set('gym_mis', all); MIS_EDIT = null; cerrarModal(); hap('ok'); toast('Listo: tus ejercicios de ' + g + ' ✓'); pintarEntrenar();
}
function misAutomatico() {
  const all = misGuardados(), g = MIS_EDIT.g;
  delete all[g]; LS.set('gym_mis', all); MIS_EDIT = null; cerrarModal(); toast('Orden automático: los que más haces arriba'); pintarEntrenar();
}
function ordenGrupo(g) {
  // Lo que añadiste hoy desde el mapa va al final de lo recomendado, sea del grupo que sea
  const extra = extrasHoy().map(x => exDe(x.name)).filter(Boolean), esX = e => extra.includes(e);
  // Cambio de equipo "solo hoy": la variante toma el lugar del original
  const cam = cambiosHoy(), puestos = Object.values(cam), pon = l => l.map(e => cam[e.name] ? exDe(cam[e.name]) || e : e);
  const exs = DATA.exercises.filter(ex => ex.group === g && !esX(ex) && !puestos.includes(ex.name));
  // v11.4: arriba «Tus ejercicios» (los que haces o los que tú acomodaste); abajo, plegado, «Más ejercicios»
  const mis = misEjercicios(g).filter(e => exs.includes(e));
  const secs = [pon(mis).concat(extra), pon(exs.filter(e => !mis.includes(e)))];
  // Con la ruta de hoy aceptada, sus ejercicios van primero (y "siguiente" los sigue en ese orden)
  const ruta = rutaAceptada(g);
  if (!ruta) return secs;
  const enRuta = pon(ruta.map(x => exDe(x.name)).filter(Boolean));
  return [enRuta].concat(secs.map(l => l.filter(e => !enRuta.includes(e))));
}
// La unidad que va después: segundos en la plancha, nada si no hay peso, "lb por lado" en barra y discos
function unidadSets(l) {
  const ex = exDe(l.name), sinPeso = (l.sets || []).every(s => s.t === 'C' || !Number(s.w));
  if (sinPeso) return ex && ex.sinPeso && ex.min >= 20 ? ' s' : '';
  return ' ' + l.unit + (ex && ex.mult === 2 ? ' por lado' : '');
}
// "4×12 con 22.5" si todas las series son iguales; "85: 10, 10, 9, 8" si solo cambia la repetición
function resumenSets(sets) {
  const t = (sets || []).filter(s => s.t !== 'C');
  if (!t.length) return '';
  const mismoPeso = t.every(s => s.w === t[0].w), mismasReps = t.every(s => s.r === t[0].r);
  if (mismoPeso && mismasReps) return t.length + '×' + t[0].r + (t[0].w ? ' con ' + t[0].w : '');
  if (mismoPeso) return (t[0].w ? t[0].w + ': ' : '') + t.map(s => s.r).join(', ');
  return t.map(s => s.w + '×' + s.r).join(' · ');
}

/* ----- Hoy (v8): el grupo en grande y un rack con una mancuerna por ejercicio; las que guardas se llenan ----- */
const DISCOS_VISTOS = {};
// Lo que trabaja cada día, en palabras de todos
const QUE_TRABAJA = { Push: 'pecho, hombros y tríceps', Pull: 'espalda y bíceps', Legs: 'piernas y glúteos', Core: 'abdomen y zona media' };
function tarjetaHoy() {
  const secs = ordenGrupo(GRUPO), todos = secs.flat(), hechosL = todos.filter(e => cardDone(e.name));
  // Lo planeado: la primera sección (tu ruta o el bloque recomendado) más lo que ya hiciste de otras
  // v11.4: «Tus ejercicios» trae alternativas (dos laterales, dos inclinados): la meta es lo que sueles hacer por sesión
  const planeados = rutaAceptada(GRUPO) ? (secs[0] || []).length : Math.min((secs[0] || []).length, porSesion(GRUPO));
  const total = Math.max(1, planeados, hechosL.length), hechos = hechosL.length;
  const clave = hoy() + GRUPO, antes = DISCOS_VISTOS[clave] === undefined ? hechos : Math.min(DISCOS_VISTOS[clave], hechos);
  DISCOS_VISTOS[clave] = hechos;
  const lado = hechos ? html`<strong>${hechos} de ${total}</strong>${hechos >= total ? 'completo' : 'hechos'}`
    : html`<strong>${total} ejercicio${total === 1 ? '' : 's'}</strong>${QUE_TRABAJA[GRUPO] || 'para hoy'}`;
  return html`<div class="hoy"><div class="grupo"><b>${GRUPO}</b><span>${lado}</span></div>${rack(hechos, total, antes)}</div>`;
}
// Rack de mancuernas: una por ejercicio; las que faltan, punteadas. Las recién guardadas caen en su lugar
function rack(hechos, total, antes) {
  const n = Math.min(total, 10), W = 40;
  let d = html`<rect class="repisa" x="0" y="27" width="${n * W}" height="3" rx="1.5"/>`;
  for (let k = 0; k < n; k++) {
    const x = k * W + 4, cls = k < hechos ? 'mancuerna' + (k >= antes ? ' entra' : '') : 'falta';
    d += html`<g class="${cls}"${k >= antes && k < hechos ? html` style="animation-delay:${(k - antes) * 110}ms"` : ''}>` +
      html`<rect x="${x}" y="4" width="8" height="21" rx="2.5"/><rect x="${x + 8}" y="12" width="16" height="5" rx="2"/><rect x="${x + 24}" y="4" width="8" height="21" rx="2.5"/></g>`;
  }
  return html`<svg class="rack" viewBox="0 0 ${n * W} 30" style="width:${Math.min(100, n * 15)}%" role="img" aria-label="${hechos} de ${total} ejercicios hechos">${crudo(d)}</svg>`;
}
// Tu día en una fila de mosaicos chicos (peso, proteína, pasos y lo que esté pendiente): cada uno abre su tarjeta
let PEND = [];
function pendientesHoy(activa, conDescarga) {
  PEND = [];
  if (FECHA) return '';
  const add = (o) => { if (o.html || o.fn) PEND.push(o); };
  const p = pesoDe(hoy());
  add({ et: 'Peso', val: p !== null ? html`<b>${p}</b> kg` : 'Pesarte', ojo: p === null, fn: p !== null ? on('corregirPesoHoy', p) : on('pesarseAhora') });
  const tot = protTotal(cargarProt(hoy())), meta = metaProt(), p6 = activa ? '' : tarjetaProt6();
  add({ et: 'Proteína', val: html`<b>${tot}</b>/${meta} g`, pct: tot / meta, ojo: !!p6, html: p6, fn: p6 ? '' : on('verTab', 'Comida') });
  const sal = saludReloj(), x = sal && sal.pasos.find(q => q.k === hoy());   // pasos de hoy: del reloj
  if (x) { const pa = tarjetaPasos(); add({ et: 'Pasos', val: html`<b>${x.v.toLocaleString('es-MX')}</b>`, pct: x.v / META_PASOS(), ojo: !!pa, html: pa, fn: pa ? '' : on('verTab', 'Progreso') }); }
  if (new Date().getDay() === 0 && !activa) add({ et: 'Cintura', val: 'Medir', ojo: true, html: tarjetaCintura() });
  if (!activa) add({ et: 'Comida de ayer', val: 'Anotar', html: tarjetaAyer() });
  const copia = tocaCopia(); if (!activa && copia && copia <= hoy()) add({ et: 'Respaldo', val: 'Guardar copia', ojo: true, fn: on('abrirRespaldo') });
  add({ et: 'Aviso de pasos', val: 'Permiso', ojo: true, html: tarjetaPermisoFondo() });
  if (conDescarga && !activa) add({ et: 'Recuperación', val: 'Descarga', ojo: true, html: tarjetaDescarga() });
  if (conDescarga && !activa && !PEND.some(o => o.val === 'Descarga')) { const n = estancadosHoy().lista.length; add({ et: 'Estancado', val: n + (n === 1 ? ' ejercicio' : ' ejercicios'), ojo: true, html: tarjetaEstancados(true) }); }
  if (sencillo() && !activa && !flujoDia()) return hoyTeToca(p, tot, meta);
  return html`<div class="mosaicos">${PEND.map((t, i) => html`<button class="${t.ojo ? 'ojo' : ''}" ${t.html ? on('abrirPendiente', i) : t.fn}>` +
    html`<span class="et">${t.et}</span><span class="v num">${t.val}</span>` +
    html`${t.pct !== undefined ? html`<i style="--p:${Math.min(100, Math.round(t.pct * 100))}%"></i>` : ''}</button>`).map(crudo)}</div>`;
}
// Modo sencillo: tu día en 3 pasos en orden (pesarte, entrenar, comida); el que sigue va resaltado
function hoyTeToca(p, tot, meta) {
  const g = GRUPO && GRUPO !== 'Trote' ? GRUPO : DATA.sugGrupo, recs = g && g !== 'Trote' ? recomendadosHoy(g) : [];
  const hechos = recs.filter(e => state[e.name] && state[e.name].done).length;
  const pasos = [
    { ok: p !== null, t: 'Pesarte', s: p !== null ? p + ' kg · listo' : 'En ayunas, después del baño: toca aquí', fn: p !== null ? on('corregirPesoHoy', p) : on('pesarseAhora') },
    { ok: recs.length > 0 && hechos === recs.length, t: g === 'Trote' ? 'Salir a correr' : 'Entrenar ' + (NOMBRE_GRUPO[g] || g || '').toLowerCase(),
      s: !recs.length ? 'Toca para ver tu plan' : hechos === recs.length ? 'Listo por hoy' : hechos ? hechos + ' de ' + recs.length + ' ejercicios · toca para seguir' : recs.length + ' ejercicios · toca para empezar',
      fn: on('empezarHoy') },
    { ok: tot >= meta, t: 'Anotar lo que comes', s: 'Llevas ' + tot + ' de ' + meta + ' g de proteína', fn: on('verTab', 'Comida') }
  ];
  const sig = pasos.findIndex(x => !x.ok);
  return html`<div class="hoytoca"><div class="t2">Hoy te toca</div><ol>${pasos.map((x, i) => html`<li class="${x.ok ? 'ok' : i === sig ? 'ya' : ''}"><button ${x.fn}>` +
    html`<i>${x.ok ? '✓' : i + 1}</i><span>${x.t}<small>${x.s}</small></span></button></li>`).map(crudo)}</ol></div>`;
}
function empezarHoy() {
  const g = GRUPO && GRUPO !== 'Trote' ? GRUPO : DATA.sugGrupo;
  const e = g && g !== 'Trote' ? recomendadosHoy(g).find(x => !(state[x.name] && state[x.name].done)) : null;
  if (e) return irAEjercicio(e.name);
  const c = document.querySelector('#vEntrenar .chips'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function abrirPendiente(i) {
  const x = PEND[i];
  if (!x) return;
  $('sheet').innerHTML = html`<button class="cerrar" style="float:right;margin:0 0 8px 12px" ${on('cerrarModal')} aria-label="Cerrar">✕</button><div class="pendiente">${crudo(x.html)}</div>`;
  abrirModal();
  $('sheet').dataset.pend = '1';
}
function pintarEntrenar() {
  if (flujoDia() && !FECHA) return pintarDia();   // elegir qué entrenar y la rutina del día (hoy.js)
  delete document.body.dataset.dia;
  const ses = sesion(), activa = sesionActiva();
  document.body.dataset.rut = GRUPO || '';
  let h = '';
  if (activa && !FECHA) {
    h += html`<div class="sesbar"><span class="dotlive"></span><div><b id="sesT">${minutos(Date.now() - ses.start)}</b>` +
      html`<div style="font-size:12px;opacity:.9">${ses.log.length} ejercicio${ses.log.length === 1 ? '' : 's'} · ${
      (n => n + (n === 1 ? ' serie' : ' series'))(seriesSesion())}</div></div>` +
      html`<button class="btn" ${on('terminarSesion')}>Terminar</button></div>`;
    h += chipsVolumen();
  }
  if (FECHA) h += html`<div class="otro">${crudo(ICO.cal)}<span>Registrando para el ${diaCorto(FECHA)}</span><button class="btn" ${on('cambiarFecha', null)}>Volver a hoy</button></div>`;
  h += avisoErrores();
  if (!FECHA && DATA.descargaCarrera) h += html`<div class="aviso">${crudo(ICO.flame)}<span>Semana de carrera: descarga. Mitad de series con el mismo peso (ya viene así). Legs a más tardar el lunes; el viernes descansas.</span></div>`;
  else if (!FECHA && descargaActiva()) h += html`<div class="aviso">${crudo(ICO.flame)}<span>Descarga adelantada hasta el ${diaCorto(LS.get('gym_descarga', {}).hasta)}` +
    html`: mitad de series y ~10 % menos carga que la vez pasada, sin llegar al fallo. <button class="link" ${on('terminarDescarga')}>Terminarla</button></span></div>`;
  if (!FECHA && !activa) h += tarjetaPostCarrera();   // una decisión: se queda a la vista
  if (!FECHA && GRUPO && GRUPO !== 'Trote') h += tarjetaHoy();
  h += pendientesHoy(activa, !FECHA && !DATA.descargaCarrera && !descargaActiva());
  const diasSin = DATA.ultimoGrupoFecha ? difDias(DATA.ultimoGrupoFecha, hoy()) - 1 : 0;
  if (!FECHA && !activa && diasSin >= 3 && !sesion().log.length)
    h += html`<div class="aviso">${crudo(ICO.flame)}<span>Llevas ${diasSin} días sin ir. Hoy toca ${DATA.sugGrupo}: aunque sean 30 minutos, cuenta.</span></div>`;
  if (FECHA && pesoDe(FECHA) === null) h += tarjetaPeso();   // otro día: el peso de ese día, a la vista
  // El buscador se abre con la lupa de la fila de grupos (casi siempre sigues tu rutina: no ocupa una fila diario)
  if (BUSCA_ABIERTA || BUSCA) h += html`<div class="buscarfila"><input class="buscar" id="buscar" type="search" placeholder="Buscar ejercicio…" value="${BUSCA}" ${ev('input', 'buscar', VALOR)}>` +
    html`<button class="link" ${on('cerrarBuscar')}>Cancelar</button></div>`;
  const corte = h.length;   // de aquí para abajo es lo que cambia al buscar
  if (BUSCA) {
    const q = BUSCA.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const res = DATA.exercises.filter(ex => (ex.ejercicio + ' ' + ex.musculo).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q));
    h += html`<h2>${res.length} resultado${res.length === 1 ? '' : 's'}</h2>${res.map(tarjetaEjercicio).map(crudo)}`;
    if (DATA.ia || DATA.local) h += html`<button class="musbtn" ${on(DATA.local ? 'abrirNuevo' : 'abrirMaquina')}>¿No aparece? Tómale foto a la máquina <span>Te digo qué ejercicio es y lo agrego a tu catálogo</span></button>`;
    return ponerEntrenar(h, corte);
  }
  const comp = parejaDisponible();
  if (comp && !FECHA) h += html`<button class="parbtn${parejaHoy() ? ' on' : ''}" ${on('alternarPareja')}><span>${
    parejaHoy() ? 'Entrenando con ' + comp.nombre + (PAR && !PAR.exs ? ' · cargando…' : '') : '¿Entrenas con ' + comp.nombre + ' hoy?'}</span><span class="sw"></span></button>`;
  h += html`<div class="chips">${BUSCA_ABIERTA ? '' : html`<button class="chip lupa" ${on('abrirBuscar')} aria-label="Buscar ejercicio">${crudo(ICO_LUPA)}</button>`}${DATA.chips.concat(['Trote']).map(g => html`<button class="chip r-${g}${g === GRUPO ? ' on' : ''}" ${on('elegirGrupo', String(g))}>` +
    html`${g === 'Trote' ? crudo(ICO.flame) : ''}<span class="cht"><span>${g}${g === DATA.sugGrupo ? html`<span class="dot"></span>` : ''}</span>` +
    html`${NOMBRE_GRUPO[g] ? html`<small>${NOMBRE_GRUPO[g]}</small>` : ''}</span></button>`).map(crudo)}</div>`;
  if (GRUPO === 'Trote') return ponerEntrenar(h + vistaTrote() + pieFecha(), corte);
  h += tarjetaFoco();
  h += tarjetaRuta();
  const hechos = ordenGrupo(GRUPO).flat().filter(e => cardDone(e.name));
  if (hechos.length) h += html`<details class="sec hechos"${PLEG['hechos' + GRUPO] || hechos.some(e => e.name === OPEN) ? ' open' : ''}` +
    html` ${ev('toggle', 'plegar', 'hechos' + GRUPO, ABIERTO)}><summary>✓ Ejercicios hechos hoy · ${hechos.length}</summary>${hechos.map(tarjetaEjercicio).map(crudo)}</details>`;
  // Lo que estás haciendo (tú o tu compañero) sube aquí y se queda abierto: no tienes que buscarlo
  const ahora = ordenGrupo(GRUPO).flat().filter(e => !cardDone(e.name) && enMarcha(e.name));
  if (ahora.length) h += html`<h2>Ahora</h2>${ahora.map(tarjetaEjercicio).map(crudo)}`;
  const secs = ordenGrupo(GRUPO).map(items => items.filter(e => !cardDone(e.name) && !ahora.includes(e)));
  if (hechos.length && !ahora.length && !secs.some(x => x.length)) h += html`<div class="tip">${crudo(ICO.check)} Terminaste todo ${GRUPO}. Toca «Terminar» arriba para ver tu resumen.</div>`;
  const acep = rutaAceptada(GRUPO), hR = acep ? acep.filter(x => cardDone(x.name)).length : 0;
  const iMis = acep ? 1 : 0, editar = html`<button class="link" ${on('editarMis', GRUPO)}>Ordenar</button>`;
  const titulos = (acep ? [html`<span>Tu ruta de hoy: ${hR} de ${acep.length}</span><button class="link" ${on('quitarRuta')}>Quitar</button>`] : [])
    .concat([html`<span>${GRUPO === 'Core' ? 'Tus ejercicios · 1 o 2 al final' : 'Tus ejercicios'}</span>${editar}`, 'Más ejercicios']);
  let primera = true;
  secs.forEach((items, i) => {
    if (!items.length) return;
    // La primera sección con ejercicios va abierta; las demás plegadas salvo que tengan algo en curso o las abras
    const activa2 = items.some(e => e.name === OPEN || state[e.name].done || state[e.name].sets.some(s => s.ok));
    const abierta = primera || activa2 || PLEG[GRUPO + i];
    // La que sigue lleva "Empezar" (solo si no hay nada en curso ni abierto; en modo sencillo ya está "Hoy te toca")
    if (primera) { SIG_NAME = !ahora.length && !OPEN && !sencillo() && !FECHA ? items[0].name : null;
      h += html`<h2${i <= iMis ? html` class="conboton"` : ''}>${titulos[i]}</h2>${items.map(tarjetaEjercicio).map(crudo)}`; SIG_NAME = null; }
    else h += html`<details class="sec"${abierta ? ' open' : ''} ${ev('toggle', 'plegar', GRUPO + i, ABIERTO)}><summary>${i === iMis ? 'Tus ejercicios' : titulos[i]} · ${items.length}</summary>` +
      html`${items.map(tarjetaEjercicio).map(crudo)}${i === iMis ? html`<div style="text-align:right">${editar}</div>` : ''}</details>`;
    primera = false;
  });
  if (!FECHA && DATA.exercises.some(e => (e.zonas || []).length)) h += html`<button class="musbtn" ${on('elegirMusculo')}>¿Quieres trabajar un músculo? <span>Te digo qué hacer hoy</span></button>`;
  ponerEntrenar(h + pieFecha(), corte);
  ANIM_ABRE = ANIM_SET = ANIM_IA = null; ANIM_PLAN = false; TRASPASO = null;
  if (!planHoy() && !PLAN_CARGANDO) setTimeout(pedirPlan, 0);
}
function pieFecha() {
  return FECHA ? '' : html`<div style="text-align:center;margin:18px 0 4px"><button class="link" ${on('elegirFecha')}>${crudo(ICO.cal.replace('class="icon"', 'class="icon" style="width:16px;height:16px;vertical-align:-3px"'))} ¿Se te olvidó registrar otro día?</button></div>`;
}
// Mientras escribes en el buscador, la casilla no se vuelve a dibujar (el teclado de Google se confunde y repite letras):
// solo cambia lo de abajo
let SOLO_CUERPO = false;
function ponerEntrenar(html, corte) {
  if (SOLO_CUERPO && $('buscar') && $('entCuerpo')) { $('entCuerpo').innerHTML = html.slice(corte); return; }
  const fijo = medirAncla();
  $('vEntrenar').innerHTML = html.slice(0, corte) + '<div id="entCuerpo">' + html.slice(corte) + '</div>';
  if (fijo) volverAncla(fijo);
}
/* ----- v11.0: lo que tocaste se queda donde estaba -----
   Entrenar se vuelve a dibujar entero (al marcar una serie, al llegar el consejo, al subir la tarjeta a "Ahora" o al aparecer la
   barra de la sesión arriba). Antes la pantalla brincaba y perdías dónde ibas. Ahora se recuerda el botón que tocaste (o su
   tarjeta) y, después de dibujar, la pantalla se corre lo justo para que quede en el mismo lugar bajo tu dedo. */
let ANCLA = null;   // { card: 'ex-…', click, args } del último toque dentro de Entrenar
document.addEventListener('click', e => {
  const t = /** @type {any} */ (e.target);
  if (!t || !t.closest || !t.closest('#vEntrenar')) return;   // el teclado y las ventanas no cambian el ancla
  const card = t.closest('.ex[id]'), b = t.closest('[data-click]');
  ANCLA = card ? { card: card.id, click: b ? b.getAttribute('data-click') : '', args: b ? b.getAttribute('data-click-a') || '' : '' } : null;
}, true);
function anclaEl(a) {
  const card = document.getElementById(a.card);
  if (!card) return null;
  if (a.click) {
    const b = Array.prototype.find.call(card.querySelectorAll('[data-click="' + a.click + '"]'), x => (x.getAttribute('data-click-a') || '') === a.args);
    if (b && b.getClientRects().length) return b;
  }
  return card.getClientRects().length ? card : null;
}
function medirAncla() {
  if (!ANCLA || TAB !== 'Entrenar' || $('vEntrenar').classList.contains('hide')) return null;
  const el = anclaEl(ANCLA), card = document.getElementById(ANCLA.card);
  if (!el || !card) return null;
  const y = el.getBoundingClientRect().top;
  return y > -40 && y < window.innerHeight ? { a: ANCLA, y: y, cy: card.getBoundingClientRect().top } : null;   // solo si lo estás viendo
}
// Si el botón ya no existe (pasó a la pestaña del otro, la serie cambió), se fija la tarjeta a la misma altura que tenía
function volverAncla(f) {
  const el = anclaEl(f.a);
  if (!el) return;
  const d = el.getBoundingClientRect().top - (el.id === f.a.card ? f.cy : f.y);
  if (Math.abs(d) > 1) window.scrollBy(0, d);
}
let BUSCA_ABIERTA = false;
const ICO_LUPA = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>';
function abrirBuscar() { BUSCA_ABIERTA = true; pintarEntrenar(); setTimeout(() => { const b = $('buscar'); if (b) b.focus(); }, 30); }
function cerrarBuscar() { BUSCA_ABIERTA = false; BUSCA = ''; pintarEntrenar(); }
function buscar(v) {
  BUSCA = v;
  SOLO_CUERPO = true;
  try { pintarEntrenar(); } finally { SOLO_CUERPO = false; }
}

/* ----- Registrar otro día ----- */
function elegirFecha() {
  const ayer = sumarDias(hoy(), -1), antier = sumarDias(hoy(), -2);
  $('sheet').innerHTML = html`<div class="t2">¿Qué día quieres registrar?</div>` +
    html`<div class="muted" style="margin:4px 0 10px">Lo que guardes quedará con esa fecha: cuenta para la rotación, tus días y tus récords.</div>` +
    html`<div class="acts" style="margin-top:0"><button class="btn ghost" ${on('cambiarFecha', String(ayer))}>Ayer · ${diaCorto(ayer)}</button>` +
    html`<button class="btn ghost" ${on('cambiarFecha', String(antier))}>${diaCorto(antier)}</button></div>` +
    html`<input type="date" id="fechaOtra" aria-label="Otra fecha" max="${ayer}" min="${sumarDias(hoy(), -60)}" value="${sumarDias(hoy(), -3)}">` +
    html`<div class="acts"><button class="btn ghost" ${on('cerrarModal')}>Cancelar</button><button class="btn" ${on('usarFechaOtra')}>Usar esta fecha</button></div>`;
  abrirModal();
}
function cambiarFecha(f) {
  if (f && f >= hoy()) f = null;
  FECHA = f || null;
  cerrarModal();
  OPEN = null; BUSCA = '';
  if (FECHA) detenerRest();
  pintarTodo();
  window.scrollTo(0, 0);
  if (FECHA) toast('Registrando para el ' + diaCorto(FECHA));
}

/* ----- Peso y cintura ----- */
let PESO_TMP = null, PESO_DIA = null;   // PESO_DIA: el botón del encabezado corrige el de HOY aunque estés en otro día
// La casilla empieza vacía: así nunca se guarda por error el peso de ayer
function tarjetaPeso() {
  const dia = diaReg();
  if (PESO_TMP === null) PESO_TMP = '';
  return crudo(html`<div class="card"><div class="peso"><div class="lbl"><div class="t1">${FECHA ? 'Peso del ' + diaCorto(dia) : 'Peso de hoy'}</div>` +
    html`<div class="muted">${DATA.ultimoPeso !== null ? html`Último: <b class="num">${DATA.ultimoPeso}</b> kg · en ayunas` : 'En ayunas, después del baño'}</div></div>` +
    html`<button class="pesobtn num${PESO_TMP === '' ? ' vacio' : ''}" ${on('tecladoPeso')}>${PESO_TMP === '' ? 'Pesar' : PESO_TMP}</button>` +
    html`<button class="okmark" ${on(PESO_TMP === '' ? 'tecladoPeso' : 'guardarPeso')} aria-label="Guardar peso">${crudo(ICO.check)}</button></div></div>`);
}
function tarjetaCintura() {
  if (LS.get('gym_cint_' + hoy(), null) !== null) return '';
  const ult = DATA.cuerpo && DATA.cuerpo.serie && DATA.cuerpo.serie[DATA.cuerpo.serie.length - 1];
  if (ult && ult.cint !== null && ult.d === ddmm(hoy())) return '';      // ya está en la hoja (desde otro celular o desde el chat)
  const ant = cinturaAnterior();
  return crudo(html`<div class="card"><div class="peso"><div class="lbl"><div class="t1">Cintura del domingo</div><div class="muted">${ant !== null ? html`La vez pasada: <b class="num">${ant}</b> cm` : 'Una vez por semana'}</div></div>` +
    html`<input id="cintura" class="in num" type="number" inputmode="decimal" step="0.5" placeholder="cm" value="${BORR.cintura || ''}" ${ev('input', 'borrador', 'cintura', VALOR)}>` +
    html`<button class="okmark" ${on('guardarCintura')} aria-label="Guardar cintura">${crudo(ICO.check)}</button></div>` +
    html`<div class="protocolo">A la altura del <b>ombligo</b> · <b>en ayunas</b> · <b>al soltar el aire</b> · cinta pegada <b>sin apretar</b></div></div>`);
}
function cinturaAnterior() {
  const s = (DATA.cuerpo && DATA.cuerpo.serie) || [];
  for (let i = s.length - 1; i >= 0; i--) if (s[i].cint !== null && s[i].cint !== undefined && s[i].d !== ddmm(hoy())) return s[i].cint;
  return DATA.cuerpo && DATA.cuerpo.actual !== undefined ? DATA.cuerpo.actual : null;
}
function guardarPeso() {
  const v = Number(PESO_TMP);
  if (!v) return toast('Pon tu peso');
  if (v < 30 || v > 250) return toast('Revisa el peso: ' + v + ' kg no parece correcto');
  PESO_TMP = null;
  const dia = PESO_DIA || diaReg(); PESO_DIA = null;
  LS.set('gym_peso_' + dia, v);
  encolar('savePeso', [v, dia], 'peso-' + dia);
  actualizarWidgets(); programarAvisoProt();
  hap('ok'); toast('Peso guardado ✓'); pintarFecha(); pintarEntrenar();
}
function guardarCintura(confirmada) {
  const v = confirmada || $('cintura').value;
  if (!v) return toast('Escribe tu cintura');
  if (Number(v) < 40 || Number(v) > 200) return toast('Revisa la cintura: ' + v + ' cm no parece correcto');
  const ant = cinturaAnterior(), dif = ant !== null ? Math.round((Number(v) - ant) * 10) / 10 : 0;
  // Más de 2 cm en una semana casi siempre es la medición, no tu cuerpo: vibra y pide confirmar
  if (!confirmada && Math.abs(dif) > 2) {
    hap('atencion'); vibrar([120, 80, 120]);
    $('sheet').innerHTML = html`<div class="t2">¿${v} cm?</div><div class="muted" style="margin:6px 0 12px">Son <b>${dif > 0 ? '+' : ''}${dif} cm</b> contra la vez pasada (${ant}` +
      html` cm). En una semana casi nunca cambia tanto. Revisa: ombligo, en ayunas, al soltar el aire, sin apretar la cinta.</div>` +
      html`<div class="acts"><button class="btn ghost" ${on('medirCinturaOtraVez')}>Medir otra vez</button>` +
      html`<button class="btn" ${on('confirmarCintura', Number(v))}>Sí, guardar ${v}</button></div>`;
    return abrirModal();
  }
  LS.set('gym_cint_' + hoy(), Number(v)); delete BORR.cintura;
  encolar('saveCintura', [Number(v), hoy()], 'cintura-' + hoy());
  programarAvisoProt();
  hap('ok'); toast('Cintura guardada ✓'); pintarEntrenar();
}

/* ----- Tarjeta de ejercicio ----- */
function anillo(hechas, total, done) {
  const R = 16, C = 2 * Math.PI * R, pct = total ? hechas / total : 0;
  return html`<svg class="ring2" viewBox="0 0 38 38"><circle cx="19" cy="19" r="${R}" fill="none" stroke="var(--line)" stroke-width="3.5"/>${
    pct ? html`<circle cx="19" cy="19" r="${R}" fill="none" stroke="${done ? 'var(--ok)' : 'var(--acc)'}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/>` : ''}</svg>`;
}
const tarjetaVisible = b => OPEN === b || (enMarcha(b) && !CERRADAS[b]);
// La tarjeta cambia de lugar (sube a "Ahora" al marcar su primera serie, o regresa): se desliza a su nuevo lugar y la pantalla
// la sigue, de modo que el botón que tocaste no se mueve de debajo de tu dedo (v11.0: ver ANCLA)
function moverTarjeta(base) {
  if (!ANCLA || ANCLA.card !== 'ex-' + base) ANCLA = { card: 'ex-' + base, click: '', args: '' };
  conTransicion(pintarEntrenar);
}
function abiertaTarjeta(name) {
  if (state[name].done) return false;
  if (OPEN === name || (enMarcha(name) && !CERRADAS[name])) return true;
  const p = companero(name);
  return !!(p && OPEN === p);
}
let SIG_NAME = null;   // la tarjeta que sigue en la lista (solo mientras se pinta la lista)
function tarjetaEjercicio(ex) {
  if (parOn() && state[parKey(ex.name)]) return tarjetaPareja(ex);
  const st = state[ex.name], abierto = abiertaTarjeta(ex.name);
  const trabajo = st.sets.filter(s => s.t !== 'C');
  const hechas = trabajo.filter(s => s.ok).length;
  const enCurso = !st.done && st.sets.some(s => s.ok);
  const log = sesion().log.find(l => l.name === ex.name);
  const par = companero(ex.name);
  let meta;
  if (st.done) {
    const sets = log ? log.sets : ex.hoySets;
    meta = html`${sets && sets.length ? resumenSets(sets) : 'Registrado'}${
      log && log.prs && log.prs.length ? html` · <b style="color:var(--acc)">Récord</b>`
        : log && log.cambio >= 1 ? html` · <b style="color:var(--ok)">↑ ${log.cambio}%</b>` : ''}`;
  } else if (enCurso) meta = html`<b style="color:var(--acc)">${hechas} de ${trabajo.length} series</b>`;
  else meta = ex.anterior.length ? 'Última (' + ex.lastWhen + '): ' + resumenSets(ex.anterior) : ex.min + '–' + ex.max + ' reps · primera vez';
  if (ex.maq) meta = html`${nombreMaq(ex)} · ${meta}`;
  if (!st.done && esExtra(ex.name)) meta = html`<b style="color:var(--pri-t)">+ Añadido hoy</b> · ${meta}`;
  else if (!st.done && esDeOtro(ex)) meta = html`Normalmente lo hace ${ex.asignado} · ${meta}`;
  let ico;
  if (st.done) ico = crudo(ICO.check);
  else if (enCurso || abierto) ico = html`${anillo(hechas, trabajo.length, false)}<span class="rt num">${hechas}/${trabajo.length}</span>`;
  else ico = html`<span class="num">${trabajo.length}</span>`;
  let h = html`<div class="ex${abierto ? ' open' : ''}${st.done ? ' done' : ''}${enCurso ? ' prog' : ''}${SIG_NAME === ex.name ? ' sig' : ''}" id="ex-${ex.name}" style="view-transition-name:ex${DATA.exercises.indexOf(ex)}">` +
    html`${SIG_NAME === ex.name && !abierto ? html`<div class="sigtxt">Siguiente</div>` : ''}` +
    html`<div class="ex-head" ${on('abrir', ex.name)}><div class="ex-ico">${ico}</div>` +
    html`<div style="flex:1;min-width:0"><div class="ex-name">${ex.ejercicio}${botonTecnica(ex)}${par && !st.done ? html`<span class="sstag">Alternado</span>` : ''}</div><div class="ex-meta">${
      ex.up && !st.done && (FECHA || esPar(ex.name) || !descargaActiva()) ? html`<span class="pill acc sube">${crudo(ICO.up)}Sube peso</span>` : ''}${badgeMod(ex)}${meta}</div></div>` +
    html`${SIG_NAME === ex.name && !abierto && !st.done ? html`<button class="btn sm empezar" ${on('abrir', ex.name)}>Empezar</button>` : ''}` +
    html`${abierto ? html`<button class="swapbtn" ${on('elegirCambio', ex.name)} aria-label="Máquina ocupada: cambiar ejercicio">⇄</button><button class="menubtn" ${on('menuEjercicio', ex.name)} aria-label="Más opciones">⋮</button>` : ''}</div>`;
  if (st.done && OPEN === ex.name) {
    h += html`<div class="ex-body"><div class="acts">${st.uid ? html`<button class="btn ghost sm" ${on('deshacer', ex.name)}>Borrar</button>` : ''}` +
      html`<button class="btn ghost sm" ${on('corregir', ex.name)}>${st.uid ? 'Corregir' : 'Registrar otra vez'}</button></div></div>`;
  } else if (abierto) h += html`<div class="ex-body${ANIM_ABRE === ex.name ? ' entra' : ''}">${crudo(cuerpoEjercicio(ex, st))}</div>`;
  return crudo(h + '</div>');
}

// Modo sencillo: una sola instrucción con lo que toca en la siguiente serie
function instruccionFacil(ex, st) {
  const k = st.sets.findIndex(x => !x.ok);
  if (k < 0) return '¡Terminaste! Toca «Guardar ejercicio» abajo.';
  const s = st.sets[k], trabajo = st.sets.filter(x => x.t !== 'C'), num = st.sets.slice(0, k + 1).filter(x => x.t !== 'C').length;
  const paso1 = String(ex.tecnica || '').split(' · ')[0].replace(/[.\s]+$/, '');
  const veces = !vacio(s.r) ? s.r : ex.min + ' a ' + ex.max;
  const peso = !vacio(s.w) && Number(s.w) > 0 ? ' con ' + s.w + ' ' + st.unit : ex.anterior.length || ex.sinPeso ? '' : pesoInicio(ex) ? ' con el peso de abajo' : ' con un peso que puedas mover bien';
  const quien = s.t === 'C' ? 'Calentamiento: hazlo ' : 'Serie ' + num + ' de ' + trabajo.length + ': hazlo ';
  return (paso1 ? paso1.charAt(0).toUpperCase() + paso1.slice(1) + '. ' : '') + quien + veces + ' veces' + peso + ' y toca ✓. Luego descansa ' + mmss(ajuste('descanso', 90)) + '.';
}
/* ----- Foto de TU máquina en el ejercicio (se queda en este celular) ----- */
// Van en IndexedDB (cientos de MB disponibles), no en localStorage (~5 MB para todo); en memoria para pintar al instante
const IDB = (() => {
  let db = null;
  const abrir = () => db || (db = new Promise((ok, no) => {
    const r = indexedDB.open('gym', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  const tx = (modo, f) => abrir().then(d => new Promise((ok, no) => { const t = d.transaction('fotos', modo); f(t.objectStore('fotos')); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }));
  return {
    todas: () => abrir().then(d => new Promise((ok, no) => {
      const out = {}, c = d.transaction('fotos').objectStore('fotos').openCursor();
      c.onsuccess = () => { const x = c.result; if (x) { out[x.key] = x.value; x.continue(); } else ok(out); };
      c.onerror = () => no(c.error);
    })),
    poner: (k, v) => tx('readwrite', st => st.put(v, k)),
    quitar: k => tx('readwrite', st => st.delete(k))
  };
})();
let FOTOS_MAQ = {}, FOTOS_IDB = false;
const fotoMaqDe = name => FOTOS_MAQ[name] || null;
// Al abrir: lee las fotos y pasa a IndexedDB las que la v8.6 guardó en localStorage
function cargarFotosMaq() {
  const viejas = LS.get('gym_fotomaq', null);
  if (viejas) FOTOS_MAQ = Object.assign({}, viejas);
  if (!window.indexedDB) return fotoAlAbrir(null);
  IDB.todas().then(m => {
    FOTOS_IDB = true;
    delete m[COPIA_ANTES];
    const comida = m[FOTO_GUARDADA]; delete m[FOTO_GUARDADA]; fotoAlAbrir(comida);   // la foto de comida que se quedó a medias
    FOTOS_MAQ = Object.assign(m, FOTOS_MAQ);
    if (!viejas) return Object.keys(m).length && DATA && pintarTab();
    return Promise.all(Object.keys(viejas).map(k => IDB.poner(k, viejas[k]))).then(() => LS.del('gym_fotomaq'));
  }).catch(e => registrarError('Fotos de máquina: ' + (e && e.message || e), 'cargarFotosMaq'));
}
function guardarFotoMaq(name, url) {
  if (url) FOTOS_MAQ[name] = url; else delete FOTOS_MAQ[name];
  if (FOTOS_IDB) {
    (url ? IDB.poner(name, url) : IDB.quitar(name)).catch(() => toast('No se pudo guardar la foto en el celular'));
    return true;
  }
  // Sin IndexedDB (navegador muy viejo): como antes
  if (LS.set('gym_fotomaq', FOTOS_MAQ)) return true;
  toast('No cupo la foto en el celular: quita fotos de otras máquinas'); return false;
}
// La foto se guarda chica (560 px): se ve bien en la tarjeta y caben muchas
function fotoChica(cv) {
  const s = Math.min(1, 560 / Math.max(cv.width, cv.height)), c = document.createElement('canvas');
  c.width = Math.round(cv.width * s); c.height = Math.round(cv.height * s);
  c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}
let FOTO_EJ = null;
function fotoParaEjercicio(name) {
  FOTO_EJ = name;
  let inp = $('fotoEj');
  if (!inp) {
    inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'fotoEj'; inp.style.display = 'none'; inp.setAttribute('capture', 'environment');
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; inp.value = '';
      if (!f || !FOTO_EJ) return;
      try { const r = await achicarFoto(f, 1280); if (guardarFotoMaq(FOTO_EJ, fotoChica(r.cv))) { hap('ok'); toast('Foto guardada ✓'); } }
      catch (e) { toast(e.message); }
      if (/^@maq-/.test(FOTO_EJ) && $('sheet').querySelector('.mq-l')) pintarMaquinas(); else cerrarModal();   // desde «Varias máquinas» se queda ahí
      pintarEntrenar();
    });
    document.body.appendChild(inp);
  }
  inp.click();
}
function verFotoMaq(name, borrar) {
  const ex = exDe(name);
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">${ex ? ex.ejercicio : (maquinaPorId(name.slice(5)) || {}).n || 'Tu máquina'}</div><button class="btn ghost sm" ${on('cerrarModal')}>✕</button></div>` +
    html`<img class="maqfoto" style="max-height:60vh;object-fit:contain" src="${fotoMaqDe(name)}" alt="">` +
    (borrar ? html`<div class="muted" style="margin:4px 0 8px">¿Quitar esta foto? Solo se borra de este celular.</div><div class="acts"><button class="btn ghost" ${on('verFotoMaq', name)}>No</button>` +
      html`<button class="btn" ${on('quitarFotoMaq', name)}>Sí, quitarla</button></div>`
      : html`<div class="acts"><button class="btn ghost" ${on('verFotoMaq', name, true)}>Quitar</button><button class="btn" ${on('fotoParaEjercicio', name)}>Tomar otra</button></div>`);
  if (!$('modal').classList.contains('show')) abrirModal();
}
/* ----- Animación del movimiento (animaciones.js): se dibuja sola, sin video ni internet ----- */
// Lugar para la animación: se monta sola en cuanto aparece en pantalla (ver montarAnimaciones)
function placaAnimacion(ex, st, grande) {
  if (!window.ANIM || !ajuste('animaciones', true) || !ex || !tieneAnim(ex)) return '';   // sinAnim: no hay dibujo de ese movimiento (mejor nada que uno equivocado); se puede crear con IA (anim-ia.js)
  const sig = st && st.sets ? st.sets.find(x => !x.ok && x.t !== 'C') : null;
  return html`<div class="anim-ej${grande ? ' grande' : ''}" data-ej="${ex.name}" data-reps="${sig && Number(sig.r) > 0 ? Number(sig.r) : 0}"></div>`;
}
function montarAnimaciones() {
  if (!window.ANIM) return;
  document.querySelectorAll('.anim-ej:not([data-lista])').forEach(el => {
    const ex = exDe(el.getAttribute('data-ej'));
    el.setAttribute('data-lista', '1');
    if (!ex) return;
    try {
      const fase = document.createElement('div'); fase.className = 'anim-fase';
      ANIM.montar(el, ex, { reps: Number(el.getAttribute('data-reps')) || 0, textoFase: fase, mov: movDe(ex) });
      el.appendChild(fase);
    } catch (e) { el.remove(); registrarError('Animación de ' + ex.ejercicio + ': ' + e.message, 'montarAnimaciones', e.stack); }
  });
}
// Cualquier pantalla que pinte un lugar para animación lo recibe dibujado (las tarjetas se repintan seguido)
let ANIM_PEND = false;
new MutationObserver(() => { if (ANIM_PEND) return; ANIM_PEND = true; requestAnimationFrame(() => { ANIM_PEND = false; montarAnimaciones(); }); })
  .observe(document.documentElement, { childList: true, subtree: true });
/* ----- Técnica y video del ejercicio (Catálogo: Q = link, R = técnica) ----- */
function badgeMod(ex) { return ex && ex.modalidad ? html`<span class="mod">${ex.modalidad}</span>` : ''; }
function botonTecnica(ex) {
  return crudo(html`<button class="vidbtn${ex.media ? ' tiene' : ''}" ${on('verTecnica', ex.name)} aria-label="Ver técnica y video">` +
    html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor"/></svg></button>`);
}
// YouTube (normal, Shorts o youtu.be) se incrusta; MP4/WebM se reproduce en bucle; GIF o imagen se muestra; lo demás, botón para abrir
function reproductor(url) {
  url = urlSegura(url);
  if (!url) return '';
  const esq = html`<div class="esq"><div class="brillo"></div><span>Cargando…</span></div>`;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    // Primero la miniatura (queda guardada en el celular); el video solo se carga si tocas ▶
    return crudo(html`<div class="media${/shorts\//.test(url) ? ' vert' : ''}" data-yt="${yt[1]}">` +
      html`<img class="thumb" src="https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg" alt="" ${ev('load', 'mediaOk', EL)} ${ev('error', 'mediaFalla', EL)}>` +
      html`<button class="play" ${on('reproducirYT', PADRE)} aria-label="Reproducir video"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>${esq}</div>`);
  }
  if (/\.(mp4|webm|mov)(\?|#|$)/i.test(url)) return html`<div class="media"><video src="${url}" autoplay muted loop playsinline controls ${ev('canplay', 'mediaOk', EL)} ${ev('error', 'mediaFalla', EL)}></video>${esq}</div>`;
  if (/\.(gif|png|jpe?g|webp)(\?|#|$)/i.test(url) || /giphy\.com\/media|tenor\.com\/.*\.gif/i.test(url))
    return html`<div class="media img"><img src="${url}" alt="Demostración del ejercicio" ${ev('load', 'mediaOk', EL)} ${ev('error', 'mediaFalla', EL)}>${esq}</div>`;
  return html`<a class="btn ghost block" style="display:block;text-align:center;text-decoration:none" href="${url}" target="_blank" rel="noopener">Abrir video</a>`;
}
function mediaOk(el) { const m = el.closest('.media'); if (m) m.classList.add('ok'); }
function mediaFalla(el) {
  const m = el.closest('.media'); if (!m) return;
  m.classList.remove('ok'); m.classList.add('falla');
  m.querySelector('.esq span').textContent = 'Sin conexión para el video';
}
// Si a los 3 s no cargó: avisa en vez de dejar un cuadro negro (sigue intentando por si llega la señal)
function vigilarMedia() {
  setTimeout(() => document.querySelectorAll('#sheet .media:not(.ok):not(.falla)').forEach(m => {
    m.classList.add('lento');
    m.querySelector('.esq span').textContent = navigator.onLine ? 'Señal lenta: sigue cargando…' : 'Sin conexión para el video';
  }), 3000);
}
function reproducirYT(m) {
  if (!navigator.onLine) return mediaFalla(m.querySelector('.thumb'));
  m.classList.remove('ok', 'lento', 'falla'); m.classList.add('jugando');
  m.querySelector('.esq span').textContent = 'Cargando…';
  m.insertAdjacentHTML('beforeend', html`<iframe src="https://www.youtube-nocookie.com/embed/${m.dataset.yt}?autoplay=1&rel=0&playsinline=1&modestbranding=1" ` +
    html`title="Video del ejercicio" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen ${ev('load', 'mediaOk', EL)}></iframe>`);
  vigilarMedia();
}
// Le pide al service worker que guarde las miniaturas y GIF del catálogo mientras hay señal
let MEDIA_PEDIDA = false;
function precargarMedia() {
  if (MEDIA_PEDIDA || !navigator.onLine || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
  const urls = [];
  DATA.exercises.forEach(e => {
    if (!e.media) return;
    const yt = e.media.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
    if (yt) urls.push('https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg');
    else if (/\.(gif|png|jpe?g|webp)(\?|#|$)/i.test(e.media)) urls.push(e.media);
  });
  if (!urls.length) return;
  MEDIA_PEDIDA = true;
  navigator.serviceWorker.controller.postMessage({ tipo: 'precache', urls: urls });
}
function verTecnica(name) {
  const ex = exDe(name);
  const puntos = (ex.tecnica || '').split(/\s*·\s*/).filter(Boolean);
  const buscar = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.ejercicio + ' técnica correcta');
  $('sheet').innerHTML = html`<div class="row between"><div class="t2" style="padding-right:8px">${ex.ejercicio}</div><button class="btn ghost sm" ${on('cerrarModal')}>✕</button></div>` +
    html`${placaAnimacion(ex, state[name] || null, true)}${botonAnim(ex, true)}` +
    (window.ANIM && ajuste('animaciones', true) && tieneAnim(ex) ? html`<div class="muted anim-tempo">${ANIM.tempoTexto(ex.tempo)}${ex.tempo ? '' : ' · tempo de hipertrofia; cámbialo en el Catálogo (columna W, ej. 3-1-1-0)'}</div>` : '') +
    html`${reproductor(ex.media)}` +
    (puntos.length ? html`<ol class="tecnica">${puntos.map(p => html`<li>${p.charAt(0).toUpperCase() + p.slice(1)}</li>`)}</ol>` : html`<div class="muted" style="margin:10px 0">Sin técnica escrita: agrégala en la columna R del Catálogo.</div>`) +
    html`<div class="muted" style="font-size:13.5px;margin:4px 0 2px"><b style="color:var(--text)">Cómo anotar el peso:</b> ${ex.howTo || '—'} · ${ex.min}–${ex.max} reps</div>` +
    (ex.ajuste ? html`<div class="muted" style="font-size:13.5px">${ex.ajuste}</div>` : '') +
    html`<div class="medialink"><input id="mediaUrl" type="url" inputmode="url" placeholder="Pega un link de YouTube, GIF o MP4" value="${ex.media || ''}">` +
    html`<button class="btn sm" ${on('guardarMedia', name)}>Guardar</button></div>` +
    html`<a class="link" style="display:inline-block;margin-top:8px" href="${buscar}" target="_blank" rel="noopener">Buscar un video en YouTube</a>`;
  abrirModal();
  vigilarMedia();
}
function guardarMedia(name) {
  const v = ($('mediaUrl').value || '').trim();
  if (v && !/^https:\/\//i.test(v)) return toast('El link debe empezar con https://');
  const base = baseDe(name);
  // El video es del ejercicio, no de la persona: se guarda en tu catálogo y, si entrenas en pareja, también en el de tu compañero
  [base, 'P|' + base].forEach(k => { const e = exDe(k); if (e) e.media = v; });
  LS.set('gym_data', DATA);
  encolar('saveMedia', [base, v], 'media-' + base);
  if (PAR && PAR.exs && PAR.exs['P|' + base]) encolar('saveMedia', [base, v], 'media-P|' + base, PAR.key);
  hap('ok'); toast(v ? 'Video guardado ✓' : 'Video quitado');
  verTecnica(name); pintarEntrenar();
}

const RIR_DE_RPE = { 10: 0, 8.5: 1.5, 7: 3 };
async function resumenCoach(s) {
  $('sheet').innerHTML = html`<div class="debrief"><div class="t2">Tu coach está revisando la sesión</div>` +
    html`<div class="brillo linea-esq" style="width:95%;margin-top:14px"></div><div class="brillo linea-esq" style="width:80%"></div><div class="brillo linea-esq" style="width:88%"></div>` +
    html`<div class="muted" style="margin-top:10px;font-size:13px">Compara cada ejercicio con la vez pasada y anota lo que aprende de ti. Puedes cerrar: te aviso cuando esté.</div>` +
    html`<div class="acts"><button class="btn ghost" ${on('cerrarModal')}>Cerrar</button></div></div>`;
  abrirModal();
  const memAntes = (DATA.memoria || []).length;
  const ses = { fecha: DATA.today, grupo: GRUPO, duracion_min: Math.max(1, Math.round((Date.now() - (s.start || Date.now())) / 60000)),
    con: parOn() ? PAR.nombre : null, foco_del_plan: planHoy() ? planHoy().foco : null, recuperacion: recuperacion(),
    ejercicios: s.log.map(l => { const ex = exDe(l.name) || {}; return {
      ejercicio: l.ej, modalidad: ex.modalidad || '', unidad: l.unit, rango: ex.min ? ex.min + '–' + ex.max : '',
      hoy: l.sets.map(x => ({ peso: x.w, reps: x.r, tipo: x.t, rir: x.rpe ? RIR_DE_RPE[x.rpe] : null })),
      anterior: (ex.anterior || []).map(a => ({ peso: Number(a.w) || 0, reps: Number(a.r) || 0, tipo: a.t || 'T' })),
      rir_anterior: ex.rirUlt === undefined ? null : ex.rirUlt, records: l.prs || [], cambio_fuerza_pct: l.cambio,
      nota: state[l.name] ? state[l.name].notas || '' : '', meta_del_plan: planHoy() ? (planHoy().ej || {})[l.name] || null : null }; }) };
  let r;
  try { r = await conLimite(apiPost('debrief', [ses]), 90000); }
  catch (e) { if ($('modal').classList.contains('show') && $('sheet').querySelector('.debrief')) cerrarModal(); return toast('No pude hacer el resumen: ' + e.message.slice(0, 80)); }
  LS.set('gym_debrief_' + hoy(), r);
  DATA.memoria = r.memoria || DATA.memoria; LS.set('gym_data', DATA);
  const nuevas = Math.max(0, (DATA.memoria || []).length - memAntes);
  r.nuevas = nuevas; LS.set('gym_debrief_' + hoy(), r);
  if ($('modal').classList.contains('show') && $('sheet').querySelector('.debrief')) { verResumenCoach(); hap('ok'); }
  else toast('Tu coach dejó el resumen de la sesión', '', { txt: 'Ver', fn: verResumenCoach });
}
// El resumen de la sesión de hoy (se guarda en el celular; antes también iba al chat, que ya no existe)
function verResumenCoach() {
  const r = LS.get('gym_debrief_' + hoy(), null);
  if (!r || !r.titulo) return;
  $('sheet').innerHTML = html`<div class="debrief"><div class="t2">${r.titulo}</div><div style="margin-top:8px;line-height:1.45">${r.resumen}</div>` +
    html`<div class="sec2"><b>Aprende</b>${r.leccion}</div><div class="sec2"><b>Próxima vez</b>${r.proxima}</div>` +
    (r.nuevas ? html`<div class="muted" style="margin-top:12px;font-size:13px">Aprendió ${r.nuevas}${r.nuevas === 1 ? ' cosa nueva' : ' cosas nuevas'} de ti</div>` : '') +
    html`<div class="acts"><button class="btn" ${on('cerrarModal')}>Listo</button></div></div>`;
  abrirModal();
}
