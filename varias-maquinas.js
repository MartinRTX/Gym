// Varias máquinas para el mismo ejercicio (v13.5): tú decides en cuáles ejercicios y cómo se llama cada una. Cada máquina lleva
// su propio historial, sugerencia, récords, paso, ajuste y foto. La misma máquina puede servir para varios ejercicios (aductores y
// abductores) y en cada uno se sigue aparte. Los ejercicios sin máquinas no cambian en nada.
// La lista va en DATA.maquinas: [{ id, n, ej: [nombres], paso, pu, aj: { nombre: texto } }]; en cuál fue cada sesión, en ex.sesiones.
// (Parte de la app: se carga después de series.js; ver el orden en index.html)

const puedeMaquinas = () => enLocal() || !!(DATA && DATA.scriptVersion && versionNum(DATA.scriptVersion) >= versionNum('9.4'));
const claveFotoMaq = id => '@maq-' + id;
// Lo último que cambiaste manda aunque todavía no suba (una lectura de la hoja a medio camino no lo regresa)
function maquinasTodas(d) {
  const op = cola().filter(o => o.action === 'saveMaquinas' && (o.k || KEY) === KEY).pop();
  return op ? op.args[0] : (d || DATA || {}).maquinas || [];
}
const maquinasDe = (name, lista) => (lista || maquinasTodas()).filter(m => m.ej.includes(name));
const maquinaPorId = id => maquinasTodas().find(m => m.id === id) || null;
const nombreMaq = ex => { const m = ex && ex.maq ? maquinaPorId(ex.maq) : null; return m ? m.n : ''; };
const fotoDeEj = ex => ex.maq ? claveFotoMaq(ex.maq) : baseDe(ex.name);   // con qué clave se guarda la foto que toca

/* ----- Cuál toca: la que elegiste; si no has elegido, la última en que lo hiciste. Con menos de dos no hay nada que elegir ----- */
function maqElegida(ex, lista) {
  const l = maquinasDe(ex.name, lista);
  if (l.length < 2) return null;
  const ses = (ex.sesiones || []).filter(s => l.some(m => m.id === s.m)), deHoy = ex.done ? ses.find(s => s.u === ex.uid) : null;
  const sel = LS.get('gym_maq_sel', {})[ex.name], ult = ses[ses.length - 1];
  return l.find(m => m.id === (deHoy ? deHoy.m : sel)) || (ult ? l.find(m => m.id === ult.m) : null) || null;
}
const setsDeSesion = s => s.s.map(a => ({ w: a[0], r: a[1], t: a[2], rpe: a[3] }));
// La fuerza estimada de cada día en una máquina (para la gráfica y los récords)
function puntosMaq(ex, id) {
  return (ex.sesiones || []).filter(s => s.m === id).map(s => {
    const c = setsDeSesion(s).filter(a => a.t !== 'C' && a.r > 0).map(a => ({ c: cargaReal(ex, a.w, s.unit), r: a.r }));
    return { k: s.k, d: ddmm(s.k), e1: Math.round(Math.max(0, ...c.map(x => x.c * (1 + x.r / 30))) * 10) / 10, c: c };
  }).filter(x => x.e1 > 0);
}

/* ----- El ejercicio visto desde una máquina: lo de siempre se guarda en ex.gral y vuelve si la quitas ----- */
const CAMPOS_MAQ = ['unit', 'sets', 'anterior', 'lastWhen', 'notaUlt', 'rirUlt', 'prog', 'hint', 'up', 'sugerido', 'ajuste', 'paso', 'step', 'pasoFijo', 'ultE1', 'best', 'bestCarga', 'repsEn'];
function verMaquina(ex, m, d) {
  if (ex.gral) {   // cada campo en su lugar: actualizar() compara el texto completo para no repintar de más
    CAMPOS_MAQ.forEach(k => { if (ex.gral[k] === undefined) delete ex[k]; else ex[k] = ex.gral[k]; });
    delete ex.gral; delete ex.maq;
  }
  if (!m) return;
  const g = {};
  CAMPOS_MAQ.forEach(k => { if (ex[k] !== undefined) g[k] = ex[k]; });
  const ses = (ex.sesiones || []).filter(s => s.m === m.id && s.k < hoy()), ult = ses[ses.length - 1];
  const U = m.paso ? m.pu : ult ? ult.unit : g.unit, paso = m.paso || pasoEj({ paso: g.paso, step: g.step, unit: g.unit }, { unit: U });
  const ant = ult ? setsEn(setsDeSesion(ult), ult.unit, U) : [], n = (g.sets || []).filter(s => s.t !== 'C').length || 3;
  const conRpe = ant.filter(a => a.t !== 'C' && a.rpe).pop(), reps = d.local || ex.min > 12 ? ex.min : Math.min(12, ex.max);
  const pts = puntosMaq(ex, m.id).filter(x => x.k < hoy()), repsEn = {};
  pts.forEach(x => x.c.forEach(a => { const k = String(Math.round(a.c * 2) / 2); repsEn[k] = Math.max(repsEn[k] || 0, a.r); }));
  Object.assign(ex, { gral: g, maq: m.id, unit: U, anterior: ant, lastWhen: ult ? ddmm(ult.k) : '', notaUlt: ult ? ult.notas || '' : '', rirUlt: conRpe ? rirDeRpe(conRpe.rpe) : null,
    prog: null, up: false, sugerido: null, hint: 'Primera vez en «' + m.n + '»: elige un peso que te deje ' + ex.min + '–' + ex.max + ' reps y que te queden 1 o 2 por hacer',
    ajuste: (m.aj || {})[ex.name] || '', paso: paso, step: paso, pasoFijo: !!m.paso, repsEn: repsEn,
    ultE1: pts.length ? pts[pts.length - 1].e1 : null, best: Math.max(0, ...pts.map(x => x.e1)) || null, bestCarga: Math.max(0, ...pts.map(x => Math.max(...x.c.map(a => a.c)))) || null,
    sets: ant.filter(a => a.t === 'C').map(a => ({ w: a.w, r: a.r, t: 'C' })).concat(Array.from({ length: n }, () => ({ w: ex.sinPeso ? 0 : '', r: reps, t: 'T' }))) });
  if (!ant.some(a => a.t !== 'C' && Number(a.r) > 0)) return;
  progresar(ex, d.ultimoPeso);
  if (d.descargaCarrera) {   // semana de carrera: la mitad de las series con el peso de la última vez, igual que en la hoja
    const w = Math.max(...ant.filter(a => a.t !== 'C').map(a => Number(a.w) || 0)), t = ex.sets.filter(s => s.t !== 'C').slice(0, Math.ceil(n / 2));
    ex.sets = ex.sets.filter(s => s.t === 'C').concat(t.map(s => ({ w: w, r: s.r, t: 'T' })));
    ex.up = false; ex.hint = 'Semana de carrera: ' + t.length + ' series con ' + w + ' ' + U + ', sin llegar al fallo';
  }
}
function conMaquinas(d) {
  if (!d || !Array.isArray(d.exercises)) return d;
  const lista = maquinasTodas(d);
  d.exercises.forEach(ex => verMaquina(ex, maqElegida(ex, lista), d));
  return d;
}
// Tras un cambio: recalcula y rehace las series de los que todavía no empiezas
function aplicarMaquinas(names) {
  conMaquinas(DATA); aplicarProgresion(DATA.exercises, DATA.ultimoPeso); LS.set('gym_data', DATA);
  names.forEach(n => { const ex = exDe(n), st = state[n]; if (ex && st && !st.done && !st.edited) { state[n] = nuevoEstado(ex, false, ''); state[n].dia = diaReg(); } });
  if (TAB === 'Entrenar') pintarEntrenar();
}
// Lo que se manda con las series
const maqDeRegistro = ex => ex && ex.maq && !esPar(ex.name) ? { maq: ex.maq, maqN: nombreMaq(ex) } : {};

/* ----- Arriba de la tarjeta: en cuál lo vas a hacer ----- */
function selectorMaquina(ex) {
  if (esPar(ex.name)) return '';
  const l = maquinasDe(ex.name);
  if (l.length < 2) return '';
  return html`<div class="quien maqs" role="group" aria-label="En qué máquina lo haces">${l.map(m => { const f = fotoMaqDe(claveFotoMaq(m.id));
    return html`<button class="${ex.maq === m.id ? 'on' : ''}" aria-pressed="${ex.maq === m.id ? 'true' : 'false'}" ${on('elegirMaquina', ex.name, m.id)}>${f ? html`<img src="${f}" alt="">` : ''}<span>${m.n}</span></button>`; })}</div>` +
    (ex.maq ? '' : html`<div class="maqs-pide">Toca en cuál máquina lo vas a hacer: cada una lleva su propio peso.</div>`);
}
function elegirMaquina(name, id) {
  const st = state[name], ex = exDe(name), m = maquinaPorId(id);
  if (!st || !ex || !m || ex.maq === id) return;
  const sel = LS.get('gym_maq_sel', {}); sel[name] = id; LS.set('gym_maq_sel', sel);
  conMaquinas(DATA); LS.set('gym_data', DATA); hap('tecla');
  delete st.ia;
  // Ya marcaste series: son las que hiciste, solo cambia en cuál máquina quedan
  if (st.sets.some(s => s.ok)) { toast('Lo que llevas se guarda en «' + m.n + '»'); return pintarEntrenar(); }
  const n = state[name] = nuevoEstado(ex, false, '');
  n.dia = diaReg(); n.notas = st.notas; n.edited = !!st.notas; guardarWip(name);
  if (ajuste('calentamiento', true) && calientaConSeries(ex) && !n.sets.some(s => s.t === 'C')) agregarCalentamiento(name, true);
  pintarEntrenar();
}

/* ----- Menú ⋮ › Varias máquinas: añadir, nombrar, foto y quitar ----- */
let MAQ_EJ = '';
function abrirMaquinas(name) { MAQ_EJ = name; pintarMaquinas(); if (!$('modal').classList.contains('show')) abrirModal(); }
const corto = n => (exDe(n) ? exDe(n).ejercicio : ejercicioDe(n)).split(' (')[0];
const txtSesion = s => resumenSets(setsDeSesion(s)) + ' ' + s.unit;
function pintarMaquinas() {
  const ex = exDe(MAQ_EJ); if (!ex) return;
  const todas = maquinasTodas(), l = maquinasDe(MAQ_EJ, todas), otras = todas.filter(m => !l.includes(m)), ses = (ex.sesiones || []).filter(s => s.u).slice().reverse();
  const fila = m => {
    const f = fotoMaqDe(claveFotoMaq(m.id)), u = ses.find(s => s.m === m.id), mas = m.ej.filter(n => n !== MAQ_EJ).map(corto);
    return crudo(html`<div class="mq-f"><button class="mq-foto" ${on('fotoDeMaquina', m.id)} aria-label="${(f ? 'Ver la foto de ' : 'Tomarle foto a ') + m.n}">${f ? html`<img src="${f}" alt="">` : 'Foto'}</button>` +
      html`<div class="mq-t"><input value="${m.n}" maxlength="30" aria-label="Nombre de la máquina" ${ev('change', 'renombrarMaquina', m.id, VALOR)}>` +
      html`<small>${u ? 'Última (' + ddmm(u.k) + '): ' + txtSesion(u) : 'Todavía sin series'}${mas.length ? ' · también en ' + mas.join(', ') : ''}</small></div>` +
      html`<button class="mis-b quitar" ${on('quitarMaquina', m.id)} aria-label="${'Quitar ' + m.n}">✕</button></div>`);
  };
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Máquinas de ${corto(MAQ_EJ)}</div><button class="btn ghost sm" ${on('cerrarModal')}>✕</button></div>` +
    html`<div class="muted" style="margin:4px 0 8px">Si tu gym tiene varias, cada una lleva su propio peso, historial y foto. Arriba del ejercicio eliges en cuál lo haces.</div>` +
    html`<div class="mq-l">${l.map(fila)}</div>` +
    html`<div class="medialink"><input id="mqNueva" maxlength="30" placeholder="${l.length ? 'Otra máquina' : 'Ej. La gris de la entrada'}" aria-label="Nombre de la máquina nueva"><button class="btn sm" ${on('anadirMaquina')}>Añadir</button></div>` +
    (l.length === 1 ? html`<div class="muted" style="margin-top:8px">Añade la segunda y te sale el botón para elegir.</div>` : '') +
    (otras.length ? html`<div class="mis-h"><b>Usar una que ya tienes</b></div><div class="mq-otras">${otras.map(m => html`<button class="btn ghost sm" ${on('usarMaquina', m.id)}>+ ${m.n}${m.ej.length ? html`<small>${m.ej.map(corto).join(', ')}</small>` : ''}</button>`)}</div>` : '') +
    (l.length && ses.length ? html`<div class="mis-h"><b>Lo que ya anotaste</b></div><div class="muted" style="font-size:13px">Si te acuerdas en cuál fue, dilo aquí y esa máquina arranca con ese peso.</div>` +
      html`<div class="mq-ses">${ses.slice(0, 8).map(s => crudo(html`<label><span><b>${ddmm(s.k)}</b> ${txtSesion(s)}</span><select aria-label="${'En cuál máquina fue el ' + ddmm(s.k)}" ${ev('change', 'maquinaDeSesion', s.u, VALOR)}>` +
        html`<option value="">Sin decir</option>${l.concat(otras.filter(m => m.id === s.m)).map(m => html`<option value="${m.id}"${m.id === s.m ? ' selected' : ''}>${m.n}</option>`)}</select></label>`))}</div>` : '');
}
function guardarMaquinas(lista) {
  const names = [...new Set(maquinasTodas().concat(lista).flatMap(m => m.ej))];
  DATA.maquinas = lista;
  encolar('saveMaquinas', [lista], 'maquinas');
  aplicarMaquinas(names);
}
const copiaMaquinas = () => JSON.parse(JSON.stringify(maquinasTodas()));
const igualMaq = (a, b) => sinAcento(a).trim() === sinAcento(b).trim();
function anadirMaquina() {
  const n = $('mqNueva').value.trim().replace(/\s+/g, ' ');
  if (!n) return toast('Ponle un nombre para reconocerla');
  const lista = copiaMaquinas(), ya = lista.find(m => igualMaq(m.n, n));
  if (ya && ya.ej.includes(MAQ_EJ)) return toast('Ya tienes una que se llama así');
  if (ya) return usarMaquina(ya.id);
  if (lista.length >= 40) return toast('Ya son 40 máquinas: quita las que no uses');
  lista.push({ id: uid(), n: n, ej: [MAQ_EJ] });
  guardarMaquinas(lista); hap('ok'); pintarMaquinas(); pedirSesiones();
}
function usarMaquina(id) {
  const lista = copiaMaquinas(), m = lista.find(x => x.id === id);
  if (!m || m.ej.includes(MAQ_EJ)) return;
  if (m.ej.length >= 12) return toast('Esa máquina ya está en 12 ejercicios');
  m.ej.push(MAQ_EJ);
  guardarMaquinas(lista); hap('ok'); pintarMaquinas(); pedirSesiones();
}
function renombrarMaquina(id, v) {
  const n = String(v).trim().replace(/\s+/g, ' ').slice(0, 30), lista = copiaMaquinas(), m = lista.find(x => x.id === id);
  if (!m || m.n === n) return;
  if (!n || lista.some(x => x.id !== id && igualMaq(x.n, n))) { toast(n ? 'Ya tienes una que se llama así' : 'El nombre no puede quedar vacío'); return pintarMaquinas(); }
  m.n = n; guardarMaquinas(lista); toast('Nombre cambiado ✓');
}
function quitarMaquina(id, si) {
  const lista = copiaMaquinas(), m = lista.find(x => x.id === id), ex = exDe(MAQ_EJ); if (!m) return;
  if (!si) {
    $('sheet').innerHTML = html`<div class="t2">¿Quitar «${m.n}» de ${corto(MAQ_EJ)}?</div><div class="muted" style="margin:6px 0 12px">Ya no sale para elegir en este ejercicio. Lo que hiciste en ella se queda guardado.</div>` +
      html`<div class="acts"><button class="btn ghost" ${on('abrirMaquinas', MAQ_EJ)}>No</button><button class="btn" ${on('quitarMaquina', id, true)}>Sí, quitarla</button></div>`;
    return;
  }
  m.ej = m.ej.filter(n => n !== MAQ_EJ); if (m.aj) delete m.aj[MAQ_EJ];
  // Sin usarse en nada y sin series: se va del todo. Si ya tenía algo, se queda en «Usar una que ya tienes»
  const sobra = !m.ej.length && !(ex.sesiones || []).some(s => s.m === id);
  if (sobra) guardarFotoMaq(claveFotoMaq(id), null);
  guardarMaquinas(sobra ? lista.filter(x => x !== m) : lista); pintarMaquinas();
}
function fotoDeMaquina(id) { const k = claveFotoMaq(id); if (fotoMaqDe(k)) verFotoMaq(k); else fotoParaEjercicio(k); }
function maquinaDeSesion(u, id) {
  const m = id ? maquinaPorId(id) : null, names = [];
  DATA.exercises.forEach(ex => (ex.sesiones || []).forEach(s => { if (s.u === u) { s.m = m ? m.id : ''; names.push(ex.name); } }));
  encolar('saveMaquinaDe', [u, m ? m.id : '', m ? m.n : ''], 'maqde-' + u);
  aplicarMaquinas(names); pintarMaquinas();
}
// La hoja solo manda las sesiones de los ejercicios con máquinas: al añadir la primera se piden de una vez
async function pedirSesiones() {
  const ex = exDe(MAQ_EJ);
  if (!ex || ex.sesiones || (!enLocal() && navigator.onLine === false)) return;
  clearTimeout(flushTimer);
  await enviar();
  if (cola().some(o => o.action === 'saveMaquinas')) return;   // no subió todavía: llegan en la siguiente lectura
  await actualizar();
  const a = document.activeElement, escribe = a && a.tagName === 'INPUT' && /** @type {any} */ (a).value && a.closest('.mq-l, .medialink');
  if ($('modal').classList.contains('show') && $('sheet').querySelector('.mq-l') && !escribe) pintarMaquinas();
}

/* ----- El paso y el ajuste (asiento, banco) son de la máquina ----- */
function fijarPasoMaq(name, p) {
  const ex = exDe(name), st = state[name], lista = copiaMaquinas(), m = lista.find(x => x.id === ex.maq); if (!m) return;
  m.paso = p; m.pu = st.unit;
  guardarMaquinas(lista); hap('ok'); toast('Listo: «' + m.n + '» sube de ' + p + ' en ' + p);
  if (st.ia && st.ia.i !== undefined) consejoIA(name, st.ia.i); else pintarEntrenar();
}
function guardarAjusteMaq(name, v) {
  const lista = copiaMaquinas(), m = lista.find(x => x.id === exDe(name).maq); if (!m) return;
  m.aj = Object.assign({}, m.aj); if (v) m.aj[name] = v; else delete m.aj[name];
  guardarMaquinas(lista);
}
