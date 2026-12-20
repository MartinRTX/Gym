// Historial (Progreso › Historial): tus entrenamientos, trotes, comidas y peso por día, para verlos, corregirlos o borrarlos.
// Sin hoja sale todo lo guardado en el celular; con hoja, lo que este celular anotó (lo más viejo está en tu hoja).
// (Parte de la app: se carga después de nuevo.js; ver el orden en index.html)

const HIST = { mes: '', filtro: 'todo', dia: '', y: 0 };   // dia: el día abierto ('' = el calendario)
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_SEM = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const diaLargo = k => k === hoy() ? 'Hoy' : k === sumarDias(hoy(), -1) ? 'Ayer' : DIAS_SEM[new Date(k + 'T12:00:00').getDay()] + ' ' + Number(k.slice(8)) + ' de ' + MESES[Number(k.slice(5, 7)) - 1];
const seriesHist = l => l.reduce((a, x) => a + x.sets.filter(s => s.t !== 'C').length, 0);

/* ----- Lo guardado, por día ----- */
/** @returns {Object<string, any>} */
function histDatos() {
  const local = enLocal(), m = {}, d = k => m[k] || (m[k] = { gym: [], trotes: [], comida: null, peso: null, cint: null, min: 0 });
  if (local) {
    const b = leerLocal();
    cola().forEach(op => { if (ACCION_LOCAL[op.action]) ACCION_LOCAL[op.action].apply(null, [b].concat(op.args)); });   // lo recién anotado que aún no se acomoda
    b.series.sort(porDia).forEach(x => d(x.day).gym.push(x));
    b.trotes.forEach(t => d(claveDia(new Date(t.ts))).trotes.push(t));
    Object.keys(b.pesos).forEach(k => { d(k).peso = b.pesos[k]; }); Object.keys(b.cinturas).forEach(k => { d(k).cint = b.cinturas[k]; });
    Object.keys(b.prot).forEach(k => { if (b.prot[k].g > 0) d(k).comida = { n: 0, p: b.prot[k].g, k: null }; });
    Object.keys(b.sesiones).forEach(k => { d(k).min = b.sesiones[k].min || 0; });
  } else {
    const vistos = {};
    trotesPendientes().concat((DATA.trotes && DATA.trotes.ultimos) || []).forEach(t => { if (t.uid && t.ts && !vistos[t.uid]) { vistos[t.uid] = true; d(claveDia(new Date(t.ts))).trotes.push(t); } });
  }
  LS.claves().forEach(c => {
    const r = /^gym_(ses|prot|peso|cint)_(\d{4}-\d{2}-\d{2})$/.exec(c); if (!r) return;
    const v = LS.get(c, null), k = r[2]; if (v === null) return;
    if (r[1] === 'ses') {
      if (!local) (v.log || []).filter(l => l.uid).forEach(l => d(k).gym.push(l));
      const u = (v.log || []).reduce((a, l) => Math.max(a, l.ts || 0), 0);
      if (!d(k).min) d(k).min = v.min || (v.start && k !== hoy() && u > v.start ? Math.round((u - v.start) / 60000) : 0);
    } else if (r[1] === 'prot') {
      if (Array.isArray(v) && v.length) { const t = v.map(macrosDe); d(k).comida = { n: v.length, p: Math.round(t.reduce((a, x) => a + (x.p || 0), 0)), k: Math.round(t.reduce((a, x) => a + (x.k || 0), 0)) || null }; }
    } else if (!local) d(k)[r[1]] = v;
  });
  Object.keys(m).forEach(k => { const x = m[k]; if (k > hoy() || !(x.gym.length || x.trotes.length || x.comida || x.peso || x.cint)) delete m[k]; });
  return m;
}
const HIST_VER = { todo: () => true, gym: x => x.gym.length || x.trotes.length, comida: x => x.comida, peso: x => x.peso || x.cint };
// "Pull y Pierna": de qué fue, según los ejercicios
const nombreGym = l => [...new Set(l.map(x => x.name.split(': ')[0]))].map(g => (TIPOS_DIA[g] || [g])[0]).join(', ').replace(/, ([^,]*)$/, ' y $1');
const txtComida = c => [c.n ? plural(c.n, 'cosa', 'cosas') : '', c.p + ' g de proteína', c.k ? c.k.toLocaleString('es-MX') + ' kcal' : ''].filter(Boolean).join(', ');
const txtGym = x => plural(x.gym.length, 'ejercicio', 'ejercicios') + ', ' + plural(seriesHist(x.gym), 'serie', 'series') + (x.min ? ', ' + minutos(x.min * 60000) : '');
const txtTrote = t => t.km + ' km' + (t.min ? ' en ' + mmss(t.min * 60) : '');

/* ----- El calendario y la lista ----- */
function vistaHistorial() {
  const todo = histDatos();
  if (HIST.dia) return vistaHistDia(HIST.dia, todo[HIST.dia]);
  if (!HIST.mes) HIST.mes = hoy().slice(0, 7);
  const f = HIST_VER[HIST.filtro], mes = HIST.mes, nomMes = MESES[Number(mes.slice(5)) - 1], n = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate(), hueco = (new Date(mes + '-01T12:00:00').getDay() + 6) % 7;
  const dias = Object.keys(todo).filter(k => k.slice(0, 7) === mes && f(todo[k])).sort().reverse(), quiere = t => HIST.filtro === 'todo' || HIST.filtro === t;
  const puntos = x => [quiere('gym') && x.gym.length ? ['gym', 'entrenamiento'] : 0, quiere('gym') && x.trotes.length ? ['tro', 'trote'] : 0, quiere('comida') && x.comida ? ['com', 'comida'] : 0, quiere('peso') && (x.peso || x.cint) ? ['pes', 'peso'] : 0].filter(Boolean);
  return html`<div class="dia-chips" role="group" aria-label="Qué ver">${[['todo', 'Todo'], ['gym', 'Entrenamientos'], ['comida', 'Comidas'], ['peso', 'Peso']].map(x => html`<button class="${HIST.filtro === x[0] ? 'on' : ''}" aria-pressed="${HIST.filtro === x[0] ? 'true' : 'false'}" ${on('histFiltro', x[0])}>${x[1]}</button>`)}</div>` +
    html`<div class="card hs-cal"><div class="hs-mes"><button ${on('histMes', -1)} aria-label="Mes anterior">${ICO_ATRAS}</button><b>${nomMes} ${mes.slice(0, 4)}</b><button class="sig" ${on('histMes', 1)} aria-label="Mes siguiente"${mes === hoy().slice(0, 7) ? ' disabled' : ''}>${ICO_ATRAS}</button></div>` +
    html`<div class="hs-grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => html`<i>${x}</i>`)}${Array.from({ length: hueco }, () => html`<span></span>`)}${Array.from({ length: n }, (_, i) => {
      const k = mes + '-' + pad(i + 1), x = todo[k], p = x ? puntos(x) : [];
      return html`<button class="num${k === hoy() ? ' hoy' : ''}${p.length ? ' hay' : ''}" ${on('histDia', k)}${k > hoy() ? ' disabled' : ''} aria-label="${(i + 1) + ' de ' + nomMes + (p.length ? ', ' + p.map(q => q[1]).join(' y ') : '')}">${i + 1}<em>${p.map(q => html`<u class="${q[0]}"></u>`)}</em></button>`; })}</div></div>` +
    html`${dias.length ? dias.map(k => { const x = todo[k], fila = (c, t, s) => html`<span class="hs-fila"><u class="${c}"></u><span><b>${t}</b>${s ? html`<small>${s}</small>` : ''}</span></span>`;
      return html`<button class="card hs-dia" ${on('histDia', k)}><strong>${diaLargo(k)}</strong>${quiere('gym') && x.gym.length ? fila('gym', nombreGym(x.gym), txtGym(x)) : ''}${quiere('gym') ? x.trotes.map(t => fila('tro', 'Trote', txtTrote(t))) : ''}${
        quiere('comida') && x.comida ? fila('com', 'Comida', txtComida(x.comida)) : ''}${quiere('peso') && x.peso ? fila('pes', x.peso + ' kg', 'Peso') : ''}${quiere('peso') && x.cint ? fila('pes', x.cint + ' cm', 'Cintura') : ''}</button>`; })
      : html`<p class="dia-vacio">Sin registros en ${nomMes}. Toca un día para agregar lo que te faltó.</p>`}${enLocal() ? '' : html`<p class="dia-vacio">Aquí sale lo que anotaste en este celular en las últimas semanas. Lo anterior está en tu hoja.</p>`}`;
}
function histFiltro(f) { HIST.filtro = f; hap('tecla'); pintarProgreso(); }
function histMes(d) { const x = new Date(HIST.mes + '-15T12:00:00'); x.setMonth(x.getMonth() + d); HIST.mes = claveDia(x).slice(0, 7); hap('tecla'); pintarProgreso(); }
function histDia(k) { HIST.dia = k; HIST.y = window.scrollY; hap('tecla'); pintarProgreso(); window.scrollTo(0, 0); }
function histVolver() { HIST.mes = HIST.dia.slice(0, 7); HIST.dia = ''; pintarProgreso(); window.scrollTo(0, HIST.y); }
// La comida se corrige con las mismas pantallas de siempre: mientras ves un día, ese es el día de la comida
function histComidaDia() {
  COMIDA_DIA = PTAB === 'Historial' && HIST.dia && HIST.dia !== hoy() ? HIST.dia : null;
  asegurarProt();
}

/* ----- Un día ----- */
function vistaHistDia(k, x) {
  x = x || { gym: [], trotes: [], comida: null, peso: null, cint: null, min: 0 };
  const t = etiquetas(k, prot.length), local = enLocal(), mas = (txt, a) => html`<button class="dia-mas" ${a}><i>+</i><span>${txt}</span></button>`, renglon = (b, s, a) => html`<button class="hs-item" ${a}><span><b>${b}</b>${s ? html`<small>${s}</small>` : ''}</span>${ICO_FLECHA}</button>`;
  return html`<button class="dia-volver" ${on('histVolver')}>${ICO_ATRAS}Historial</button><h1 class="dia-t">${diaLargo(k)}</h1>` +
    html`<h2 class="dia-h2">${x.gym.length ? nombreGym(x.gym) : 'Entrenamiento'}</h2>${x.gym.length ? html`<p class="hs-res">${txtGym(x)}</p><div class="card hs-lista">${x.gym.map(g => renglon(ejercicioDe(g.name), resumenSets(setsEn(g.sets, g.unit, unidadPref() || g.unit)) + (g.sets.some(s => Number(s.w) > 0) ? ' ' + (unidadPref() || g.unit) : ''), on('histEditar', g.uid)))}</div>` : ''}${mas('Agregar ejercicio', on('histElegir'))}${
      x.gym.length ? html`<div class="hs-acc"><button class="btn ghost" ${on('histMover')}>Cambiar de día</button><button class="btn hs-rojo" ${on('histBorrarEntreno')}>Borrar entrenamiento</button></div>` : ''}` +
    html`${x.trotes.length ? html`<h2 class="dia-h2">Trote</h2><div class="card hs-lista">${x.trotes.map(q => renglon(txtTrote(q), [q.tipo, q.fc ? q.fc + ' ppm' : ''].filter(Boolean).join(', '), on('histTrote', q.uid)))}</div>` : ''}` +
    html`<h2 class="dia-h2">Comida</h2>${prot.length ? html`<p class="hs-res">${txtComida(x.comida || { n: prot.length, p: protTotal(), k: null })}</p>${COMIDAS.concat([[null, 'Sin comida marcada', '']]).map(c => { const idx = prot.map((_, i) => i).filter(i => (t[i] || null) === c[0]);
      return idx.length ? html`<div class="hs-sub">${c[1]}</div><div class="card hs-lista">${idx.map(i => { const m = macrosDe(prot[i]); return renglon(tDe(prot[i]), Math.round(m.p || 0) + ' g de proteína' + (m.k ? ', ' + Math.round(m.k) + ' kcal' : ''), on('abrirItemDia', i)); })}</div>` : ''; })}` : x.comida ? html`<p class="hs-res">${txtComida(x.comida)}</p>` : ''}${mas('Agregar comida', on('histComer'))}${
      prot.length ? html`<div class="hs-acc"><button class="btn hs-rojo" ${on('histBorrarComidas')}>Borrar comidas del día</button></div>` : ''}` +
    html`<h2 class="dia-h2">Cuerpo</h2><div class="card hs-lista">${renglon(x.peso ? x.peso + ' kg' : 'Agregar peso', x.peso ? 'Peso' : '', on('histMedida', 'peso', x.peso || ''))}${x.cint || local ? renglon(x.cint ? x.cint + ' cm' : 'Agregar cintura', x.cint ? 'Cintura' : '', on('histMedida', 'cint', x.cint || '')) : ''}</div>`;
}
const histHoja = (titulo, cuerpo) => { $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">${titulo}</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>${cuerpo}`; abrirModal(); };
function histListo() { verTab('Progreso'); }
function histComer() { comidaDe(HIST.dia); }

/* ----- Guardar y borrar (igual sin hoja y con hoja: se quita el registro y se sube corregido) ----- */
function histRefrescar() { pintarTab(); actualizarWidgets(); enviar().then(() => { if (enLocal()) return actualizar(); ULT_LECTURA = 0; refrescar(); }); }
const sesDe = k => LS.get('gym_ses_' + k, null);
function histQuitarReg(k, x) {
  const q = cola(), pend = q.find(op => op.action === 'saveExercise' && op.args[0].uid === x.uid);
  if (pend) guardarCola(q.filter(op => op !== pend));
  if (!pend || pend.enviado) encolar('undoById', [x.uid], null, claveDe(x.name));
  const s = sesDe(k); if (s) { s.log = s.log.filter(l => l.uid !== x.uid); LS.set('gym_ses_' + k, s); }
  if (k === hoy() && state[x.name] && state[x.name].uid === x.uid) { state[x.name] = nuevoEstado(exDe(x.name), false, ''); state[x.name].dia = k; }
}
// Uno que faltó: queda al final de lo que hiciste ese día
const tsNuevo = k => { const d = histDatos()[k], u = d ? d.gym.reduce((a, g) => Math.max(a, g.ts || 0), 0) : 0; return u ? u + 60000 : k === hoy() ? Date.now() : new Date(k + 'T12:00:00').getTime(); };
function histPonerReg(k, x) {
  const id = uid(), ex = exDe(x.name), unit = x.unit || 'kg', sets = x.sets.map(s => ({ w: Number(s.w || 0), r: Number(s.r), t: s.t || 'T', rpe: s.rpe || '' })), ts = x.ts || tsNuevo(k);
  encolar('saveExercise', [{ name: x.name, unit: unit, sets: sets, rpe: x.rpe || '', notas: x.notas || '', ts: ts, uid: id, day: k }], null, claveDe(x.name));
  const s = sesDe(k) || (enLocal() && k !== hoy() ? null : { start: null, log: [], ended: k !== hoy() });
  if (s) { s.log.push({ name: x.name, ej: ejercicioDe(x.name), sets: sets, unit: unit, prs: [], uid: id, cambio: null, ts: ts, vol: ex ? sets.filter(q => q.t !== 'C').reduce((a, q) => a + cargaVol(ex, q.w, unit) * q.r, 0) : 0 }); LS.set('gym_ses_' + k, s); }
  if (k === hoy() && state[x.name]) state[x.name] = Object.assign(nuevoEstado(ex, true, id), { unit: unit, dia: k, sets: sets.map(q => ({ w: q.w, r: q.r, t: q.t, ok: true })) });
}
// El mismo momento del día, en otra fecha (así se respeta el orden en que los hiciste)
const tsEn = (ts, k) => { const d = new Date(ts); return new Date(k + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())).getTime(); };
// Cuánto duró el entrenamiento de ese día (sin hoja; la hoja no guarda ese dato)
const histMin = (k, min) => { if (enLocal()) encolar(min ? 'saveSesion' : 'borrarSesion', min ? [k, { min: min }] : [k], 'ses-' + k); };

/* ----- Un ejercicio de ese día ----- */
/** @type {any} */
let HIST_ED = null;
const histReg = id => { const d = histDatos()[HIST.dia]; return d ? d.gym.find(x => x.uid === id) : null; };
// Se edita en tu unidad: lo que estaba en la otra se convierte al abrirlo
function histEditar(id) { const x = histReg(id); if (!x) return; const de = x.unit || 'kg', U = unidadPref() || de; HIST_ED = { de: x, name: x.name, unit: U, sets: setsEn(x.sets, de, U) }; pintarHistEd(); abrirModal(); }
function histElegir() {
  histHoja('Agregar ejercicio', html`<input class="buscar" id="histQ" type="search" placeholder="Buscar ejercicio" ${ev('input', 'histBuscar', VALOR)}><div class="dia-lista" id="histL"></div>`);
  histBuscar('');
}
function histBuscar(v) {
  const q = sinAcento(v.trim()), dia = histDatos()[HIST.dia], ya = dia ? dia.gym.map(x => x.name) : [];
  const l = DATA.exercises.filter(e => !ya.includes(e.name) && (!q || sinAcento(e.ejercicio + ' ' + e.musculo).includes(q))).sort((a, b) => (b.anterior.length ? 1 : 0) - (a.anterior.length ? 1 : 0)).slice(0, 40);
  $('histL').innerHTML = html`${l.length ? l.map(e => html`<button class="dia-fila sel" ${on('histNuevo', e.name)}>${musculoSvg([zonaDe(e)])}<div class="txt"><b>${e.ejercicio}</b><span>${e.musculo}</span></div></button>`) : html`<p class="dia-vacio">No encontré ese ejercicio.</p>`}`;
}
function histNuevo(name) {
  const ex = exDe(name), a = ex.anterior.length ? ex.anterior : ex.sets;
  const de = ex.unit || 'kg', U = unidadPref() || de;
  HIST_ED = { de: null, name: name, unit: U, sets: a.map(s => ({ w: enUnidad(s.w, de, U), r: s.r, t: s.t || 'T' })) }; pintarHistEd();
}
const histSinPeso = E => { const ex = exDe(E.name); return ex ? ex.sinPeso : E.sets.every(s => !Number(s.w)); };
function pintarHistEd() {
  const E = HIST_ED, ex = exDe(E.name), sin = histSinPeso(E), dato = (s, i, k, txt) => html`<span class="hs-in"><input class="num" type="number" inputmode="decimal" min="0" value="${s[k]}" aria-label="${txt} de la serie ${i + 1}" ${ev('input', 'histDato', i, k, VALOR)}>${k === 'w' ? html`<small class="eq" id="hsEq${i}">${equivTxt(s.w, E.unit)}</small>` : ''}</span>`;
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">${ejercicioDe(E.name)}</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div><p class="dia-s">${diaLargo(HIST.dia)}</p>` +
    html`${sin ? '' : html`<div class="nv-chips hs-uni" role="group" aria-label="Unidad">${['kg', 'lb'].map(u => html`<button class="${E.unit === u ? 'on' : ''}" aria-pressed="${E.unit === u ? 'true' : 'false'}" ${on('histUnidad', u)}>${u}</button>`)}</div>`}<div class="hs-sets${sin ? ' sin' : ''}"><i>Serie</i>${sin ? '' : html`<i>${E.unit}</i>`}<i>${sin && ex && ex.min >= 20 ? 'Segundos' : 'Reps'}</i><i></i>${
      E.sets.map((s, i) => html`<b class="num">${s.t === 'C' ? 'Calent.' : i + 1}</b>${sin ? '' : dato(s, i, 'w', 'Peso')}${dato(s, i, 'r', 'Repeticiones')}<button class="dia-x" ${on('histQuitarSerie', i)} aria-label="Quitar la serie ${i + 1}">✕</button>`)}</div>` +
    html`<button class="dia-mas" ${on('histMasSerie')}><i>+</i><span>Agregar serie</span></button><p class="nv-error" id="histMal" role="alert"></p><button class="btn block" ${on('histGuardar')}>Guardar</button>${E.de ? html`<button class="btn block hs-rojo" ${on('histBorrarEj')}>Borrar este ejercicio</button>` : ''}`;
}
function histDato(i, k, v) { HIST_ED.sets[i][k] = v; $('histMal').textContent = ''; const q = $('hsEq' + i); if (q && k === 'w') q.textContent = equivTxt(v, HIST_ED.unit); }
// Cambiar la unidad aquí la cambia en toda la app (y lo que escribiste se convierte)
function histUnidad(u) { if (u === HIST_ED.unit) return; HIST_ED.sets = setsEn(HIST_ED.sets, HIST_ED.unit, u); HIST_ED.unit = u; cambiarUnidad(u); pintarHistEd(); }
function histQuitarSerie(i) { HIST_ED.sets.splice(i, 1); hap('tecla'); pintarHistEd(); }
function histMasSerie() { const l = HIST_ED.sets, u = l[l.length - 1] || { w: '', r: '' }; l.push({ w: u.w, r: u.r, t: 'T' }); hap('tecla'); pintarHistEd(); }
function histGuardar() {
  const E = HIST_ED, k = HIST.dia, sin = histSinPeso(E);
  const mal = !E.sets.length ? 'Agrega al menos una serie' : E.sets.some(s => !(Number(s.r) > 0)) ? 'A una serie le faltan las repeticiones' : !sin && E.sets.some(s => vacio(s.w) || !(Number(s.w) >= 0)) ? 'A una serie le falta el peso' : E.sets.some(s => Number(s.w) > 1500 || Number(s.r) > 3600) ? 'Revisa los números: hay uno demasiado grande' : '';
  if (mal) { $('histMal').textContent = mal; return; }
  if (E.de) histQuitarReg(k, E.de);
  histPonerReg(k, Object.assign({}, E.de || {}, { name: E.name, unit: E.unit, sets: E.sets }));
  HIST_ED = null; cerrarModal(); hap('ok'); histRefrescar(); toast(E.de ? 'Corregido' : 'Agregado');
}
// Lo que se deshace se regresa tal como estaba, aunque ya estés viendo otro día
function histBorrarEj() {
  const x = HIST_ED.de, k = HIST.dia; HIST_ED = null; histQuitarReg(k, x); cerrarModal(); histRefrescar();
  toast(ejercicioDe(x.name) + ': borrado', '', { txt: 'Deshacer', fn: () => { histPonerReg(k, x); histRefrescar(); } });
}

/* ----- El entrenamiento completo ----- */
function histBorrarEntreno() {
  const x = histDatos()[HIST.dia]; if (!x) return;
  histHoja('¿Borrar este entrenamiento?', html`<p class="nv-txt">${nombreGym(x.gym)}, ${diaLargo(HIST.dia).toLowerCase()}: ${txtGym(x)}. Deja de contar en tu progreso, tu racha y tus récords. Tus comidas y tu peso se quedan.</p><button class="btn block hs-rojo" ${on('histBorrarEntrenoYa')}>Borrar entrenamiento</button><button class="btn ghost block" ${on('cerrarModal')}>Cancelar</button>`);
}
function histBorrarEntrenoYa() {
  const k = HIST.dia, x = histDatos()[k], ses = sesDe(k), rut = k === hoy() ? rutinaHoy() : null; cerrarModal(); if (!x) return;
  x.gym.forEach(g => histQuitarReg(k, g)); histMin(k, 0);
  if (k !== hoy()) LS.del('gym_ses_' + k); else if (!sesionActiva()) { LS.del('gym_ses_' + k); rutinaSinEmpezar(); }
  histRefrescar(); hap('ok');
  toast('Entrenamiento borrado', '', { txt: 'Deshacer', fn: () => {
    if (ses) LS.set('gym_ses_' + k, Object.assign({}, ses, { log: (sesDe(k) || { log: [] }).log }));
    x.gym.forEach(g => histPonerReg(k, g)); if (x.min) histMin(k, x.min);
    if (rut) { guardarRutina(rut); DIA.paso = ''; }
    histRefrescar();
  } });
}
function histMover() {
  histHoja('¿Qué día fue?', html`<p class="nv-txt">Se pasan todos los ejercicios de ese entrenamiento.</p><input class="campo" type="date" id="histF" aria-label="Día del entrenamiento" max="${hoy()}" value="${HIST.dia}"><p class="nv-error" id="histMal" role="alert"></p><button class="btn block" ${on('histMoverYa')}>Cambiar de día</button>`);
}
function histMoverYa() {
  const k = HIST.dia, a = $('histF').value, todo = histDatos(), x = todo[k], alla = todo[a] ? todo[a].gym.map(g => g.name) : [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || a > hoy() || a === k) { $('histMal').textContent = 'Elige otro día que ya haya pasado'; return; }
  if (x.gym.some(g => alla.includes(g.name))) { $('histMal').textContent = 'Ese día ya tiene alguno de estos ejercicios. Corrígelo ahí o borra uno'; return; }
  x.gym.forEach(g => { histQuitarReg(k, g); histPonerReg(a, Object.assign({}, g, { ts: tsEn(g.ts || Date.now(), a) })); });
  histMin(k, 0); if (x.min) histMin(a, x.min + (todo[a] ? todo[a].min : 0));
  if (k !== hoy()) LS.del('gym_ses_' + k); else if (!sesionActiva()) { LS.del('gym_ses_' + k); rutinaSinEmpezar(); }
  cerrarModal(); HIST.dia = a; hap('ok'); histRefrescar(); toast('Movido al ' + diaCorto(a));
}

/* ----- Comidas, trote y medidas ----- */
function histBorrarComidas() {
  histHoja('¿Borrar las comidas de este día?', html`<p class="nv-txt">Se quitan ${plural(prot.length, 'cosa', 'cosas')} de ${diaLargo(HIST.dia).toLowerCase()}. Tu entrenamiento y tu peso se quedan.</p><button class="btn block hs-rojo" ${on('histBorrarComidasYa')}>Borrar comidas</button><button class="btn ghost block" ${on('cerrarModal')}>Cancelar</button>`);
}
function histBorrarComidasYa() {
  const dia = diaComida(), antes = prot.slice(), t = etiquetas(dia, prot.length); cerrarModal();
  ponerComidas(dia, [], []); toast('Comidas borradas', '', { txt: 'Deshacer', fn: () => ponerComidas(dia, antes, t) });
}
// Deja un día con esta lista de comida, sea o no el que está en pantalla
function ponerComidas(dia, lista, t) {
  LS.set('gym_protmeal_' + dia, t); LS.set('gym_prot_' + dia, lista);
  if (PROT_DIA === dia && diaComida() === dia) { prot = lista.slice(); return cambiarProt(); }
  sincronizarDia(dia, lista); if (dia === hoy()) { programarAvisoProt(); actualizarWidgets(); }
  pintarTab();
}
const histUnTrote = id => { const d = histDatos()[HIST.dia]; return d ? d.trotes.find(t => t.uid === id) : null; };
function histTrote(id) {
  const t = histUnTrote(id); if (!t) return;
  const campo = (k, txt) => html`<label class="nv-campo"><span>${txt}</span><input class="campo num" type="number" inputmode="decimal" min="0" step="any" id="hist_${k}" value="${t[k] || ''}"></label>`;
  histHoja('Trote', html`<p class="dia-s">${diaLargo(HIST.dia)}</p>${campo('km', 'Kilómetros')}${campo('min', 'Minutos')}${campo('fc', 'Pulso promedio')}<p class="nv-error" id="histMal" role="alert"></p><button class="btn block" ${on('histTroteGuardar', id)}>Guardar</button><button class="btn block hs-rojo" ${on('histTroteBorrar', id)}>Borrar este trote</button>`);
}
function histQuitarTrote(id) {
  const q = cola(), pend = q.find(op => op.action === 'saveTrote' && op.args[0].uid === id);
  if (pend) guardarCola(q.filter(op => op !== pend));
  if (!pend || pend.enviado) encolar('undoTrote', [id]);
  DATA.trotes.ultimos = (DATA.trotes.ultimos || []).filter(t => t.uid !== id);
}
const datosTrote = t => ({ km: t.km, min: t.min || '', fc: t.fc || '', cad: t.cad || '', notas: t.notas || '', tipo: t.tipo || '', ts: t.ts, uid: uid() });
function histTroteGuardar(id) {
  const t = histUnTrote(id), n = k => Number($('hist_' + k).value), km = n('km');
  if (!t) return;
  if (!(km > 0) || km > 300 || n('min') < 0 || n('min') > 3000 || n('fc') < 0 || n('fc') > 250) { $('histMal').textContent = 'Revisa los números'; return; }
  const nuevo = Object.assign(datosTrote(t), { km: km, min: n('min') || '', fc: n('fc') || '' });
  histQuitarTrote(id); encolar('saveTrote', [nuevo]);
  cerrarModal(); hap('ok'); histRefrescar(); toast('Corregido');
}
function histTroteBorrar(id) {
  const t = histUnTrote(id); histQuitarTrote(id); cerrarModal(); histRefrescar();
  if (t) toast('Trote borrado', '', { txt: 'Deshacer', fn: () => { encolar('saveTrote', [datosTrote(t)]); histRefrescar(); } });
}
function histMedida(cual, v) {
  const peso = cual === 'peso';
  histHoja(peso ? 'Peso' : 'Cintura', html`<p class="dia-s">${diaLargo(HIST.dia)}</p><label class="nv-campo"><span>${peso ? 'Kilogramos' : 'Centímetros'}</span><input class="campo num" type="number" inputmode="decimal" step="any" id="histV" value="${v}"></label><p class="nv-error" id="histMal" role="alert"></p><button class="btn block" ${on('histMedidaGuardar', cual)}>Guardar</button>${
    v !== '' && enLocal() ? html`<button class="btn block hs-rojo" ${on('histMedidaBorrar', cual, v)}>Borrar</button>` : ''}`);
}
const CLAVE_MED = { peso: 'gym_peso_', cint: 'gym_cint_' }, tagMedida = (cual, k) => (cual === 'peso' ? 'peso-' : 'cintura-') + k;
function histPonerMedida(cual, k, v) { LS.set(CLAVE_MED[cual] + k, v); encolar(cual === 'peso' ? 'savePeso' : 'saveCintura', [v, k], tagMedida(cual, k)); pintarFecha(); histRefrescar(); }
function histMedidaGuardar(cual) {
  const v = Number($('histV').value);
  if (!(cual === 'peso' ? v >= 30 && v <= 250 : v >= 40 && v <= 200)) { $('histMal').textContent = 'Revisa el número'; return; }
  cerrarModal(); hap('ok'); histPonerMedida(cual, HIST.dia, v); toast('Guardado');
}
function histMedidaBorrar(cual, v) {
  const k = HIST.dia; LS.del(CLAVE_MED[cual] + k); encolar(cual === 'peso' ? 'borrarPeso' : 'borrarCintura', [k], tagMedida(cual, k));
  cerrarModal(); pintarFecha(); histRefrescar(); toast('Borrado', '', { txt: 'Deshacer', fn: () => histPonerMedida(cual, k, v) });
}

/* ----- Terminar sin guardar: lo empezaste sin querer, o no quieres que cuente ----- */
// Solo lo de esta sesión: si ya habías entrenado y terminado hoy, eso se queda
const deEstaSesion = () => { const s = sesion(); return s.log.filter(l => !s.antes || l.ts >= s.start); };
function rutinaSinEmpezar() { const r = rutinaHoy(); if (r) { r.empezada = false; r.act = []; r.ver = ''; r.cal.forEach(c => { c.ok = false; }); guardarRutina(r); } DIA.paso = ''; }
function confirmarDescartar() {
  const l = deEstaSesion();
  $('sheet').innerHTML = html`<div class="t2">¿Terminar sin guardar?</div><p class="nv-txt" style="margin-top:6px">Se borran ${plural(l.length, 'ejercicio', 'ejercicios')} y ${plural(seriesHist(l), 'serie', 'series')} de esta sesión. No cuentan para tu progreso, tu racha ni tus récords.${sesion().antes ? ' Lo que ya habías terminado hoy se queda.' : ''}</p><button class="btn block hs-rojo" ${on('descartarSesion')}>Terminar sin guardar</button><button class="btn ghost block" ${on('terminarSesion')}>Regresar</button>`;
}
function descartarSesion() {
  const k = hoy(), antes = sesion().antes;
  deEstaSesion().forEach(l => histQuitarReg(k, l));
  Object.keys(state).forEach(n => { const st = state[n]; if (!esPar(n) && !st.done && (st.edited || st.sets.some(x => x.ok))) { state[n] = nuevoEstado(exDe(n), false, ''); state[n].dia = k; } });
  ['gym_wip_', 'gym_super_', 'gym_debrief_'].forEach(c => LS.del(c + k));
  if (antes) {
    const q = sesion(); q.start = antes.start; q.ended = true; delete q.antes; guardarSesion(q);
    const r = rutinaHoy(); if (r) { r.act = []; r.ver = ''; guardarRutina(r); }
  } else { LS.del('gym_ses_' + k); rutinaSinEmpezar(); }
  cerrarModal(); OPEN = ''; detenerRest(); soltarPantalla(); histRefrescar(); window.scrollTo(0, 0);
  toast('Terminado sin guardar. No cuenta en nada');
}
