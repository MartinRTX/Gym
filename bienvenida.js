// La primera vez que abres la app: 11 preguntas (como el primer día con un entrenador) y tu plan. También sirve para rehacerlo desde Ajustes.
// Las metas y la rutina las calcula plan.js; los dibujos son de figuras.js; tus respuestas viven en gym_inicio mientras contestas.
// (Parte de la app: se carga después de local.js; ver el orden en index.html)

/** @type {any} */
let BN = null;   // { i: paso, r: respuestas, rehacer: viene de Ajustes, solo: [preguntas a cambiar] o null si son todas }
const BN_VACIO = { objetivo: '', nombre: '', edad: '', sexo: '', talla: 170, peso: 70, cuerpo: null, meta: null, pesoMeta: null, zonas: [], exp: null, dias: [], min: 60, equipo: '', molestias: [], medico: false, actividad: null };
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES_BN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const BN_REPARTO = { 1: 'Con un día, trabajas todo el cuerpo.', 2: 'Cuerpo completo las dos veces.', 3: 'Cuerpo completo, tres sesiones distintas.', 4: 'Torso dos veces y pierna dos veces.',
  5: 'Torso, pierna, empuje, jalón y pierna.', 6: 'Empuje, jalón y pierna, dos vueltas.' };
const BN_QUITADO = { empuje: 'press de pecho', inclinado: 'press inclinado', aperturas: 'aperturas', hombro: 'press de hombro', jalon: 'jalones', sentadilla: 'sentadilla y prensa', bisagra: 'peso muerto', gluteo: 'hip thrust',
  unilateral: 'zancadas', cuadriceps: 'extensión de cuádriceps', pantorrilla: 'pantorrilla', biceps: 'curl', triceps: 'tríceps', core: 'abdomen', posterior: 'hombro posterior' };
const numeroBN = (v, d) => v.toLocaleString('es-MX', { maximumFractionDigits: d === undefined ? 1 : d });
// Lo escrito en las casillas es texto: para calcular, números
const bnNum = r => Object.assign({}, r, { talla: Number(r.talla), peso: Number(r.peso), edad: Number(r.edad) });
const figHoy = r => ({ sexo: r.sexo || 'x', grasa: r.cuerpo === null ? grasaDeImc(PLAN.imc(bnNum(r))) : GRASA_FIG[r.cuerpo] });
const figMeta = r => ({ sexo: r.sexo || 'x', grasa: GRASA_FIG[r.meta === null ? r.cuerpo : r.meta], fuerza: r.objetivo === 'musculo' || r.objetivo === 'fuerza' ? 0.7 : 0.25 });
const adulto = r => Number(r.edad) >= 18;   // a menores no se les pone peso meta

/* ----- Piezas ----- */
const puesto = si => html`class="${si ? 'on' : ''}" aria-pressed="${si ? 'true' : 'false'}"`;
const opcionBN = (k, v, dib, t, s) => html`<button class="bn-op${BN.r[k] === v ? ' on' : ''}" aria-pressed="${BN.r[k] === v ? 'true' : 'false'}" ${on('bnPon', k, v)}>${DIB(dib)}<span><b>${t}</b><small>${s}</small></span></button>`;
const etiquetasBN = (nombres, sel, accion) => html`<div class="bn-et">${Object.keys(nombres).map(k => html`<button ${puesto(sel.includes(k))} ${on(accion, k)}>${nombres[k][0]}</button>`)}</div>`;
const figuras5 = (k, r) => html`<div class="bn-figs" role="group">${GRASA_FIG.map((g, i) => html`<button ${puesto(r[k] === i)} aria-label="Figura ${i + 1} de 5, de más delgada a más pesada" ${on('bnPon', k, i)}>${
  figuraSvg(k === 'meta' ? Object.assign(figMeta(r), { grasa: g }) : { sexo: r.sexo || 'x', grasa: g })}</button>`)}</div>`;
// Regla que se desliza: cada marca son 9 px. El número también se puede escribir
const REGLAS_BN = { talla: { min: 130, max: 215, paso: 1, cada: 10, u: 'cm', t: 'Estatura' }, peso: { min: 35, max: 200, paso: 0.5, cada: 5, u: 'kg', t: 'Peso' } };
function reglaBN(k, r) {
  const q = REGLAS_BN[k], marcas = [];
  for (let v = q.min; v <= q.max; v += q.cada) marcas.push(html`<i style="left:${(v - q.min) / q.paso * 9}px">${v}</i>`);
  return html`<div class="bn-medida"><div class="bn-mcab"><label for="bn_${k}">${q.t}</label><span><input id="bn_${k}" class="num" type="number" inputmode="decimal" min="${q.min}" max="${q.max}" step="${q.paso}" value="${r[k]}" ${ev('input', 'bnNumero', k, VALOR)}> ${q.u}</span></div><div class="bn-regla" data-regla="${k}" aria-hidden="true"><div class="bn-cinta" style="width:${(q.max - q.min) / q.paso * 9}px">${marcas}</div></div></div>`;
}
// Reloj con el tiempo marcado (la vuelta completa son 90 min)
function relojBN(m) {
  const a = m / 90 * 2 * Math.PI * 0.999, x = 20 + 15 * Math.sin(a), y = 20 - 15 * Math.cos(a);
  return html`<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" class="aro"/><path d="M20,5 A15,15 0 ${m > 45 ? 1 : 0} 1 ${x.toFixed(2)},${y.toFixed(2)}" class="arco"/></svg>`;
}
// La figura crece con tu estatura y se ensancha con tu peso
function figuraTalla(r) {
  const alto = Math.max(62, Math.min(100, 100 - (205 - Number(r.talla)) * 0.5));
  return html`<div class="bn-fig" style="height:${alto.toFixed(1)}%">${figuraSvg({ sexo: r.sexo || 'x', grasa: grasaDeImc(PLAN.imc(bnNum(r))) })}</div>`;
}
const avisoEdad = r => {
  const e = Number(r.edad);
  return r.edad === '' ? '' : (e < 14 && String(r.edad).length > 1) || e > 90 ? 'La app es para personas de 14 a 90 años.' : e >= 14 && e < 18 ? 'Entrena con un adulto o entrenador que revise tu técnica.' : '';
};
const ICO_SOL = crudo('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/></svg>');
const ICO_LUNA = crudo('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.2 8.2 0 0 1 9.5 4 8.2 8.2 0 1 0 20 14.5z"/></svg>');
const ICO_ATRAS = crudo('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
const ICO_FLECHA = crudo('<svg class="bn-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>');

/* ----- Las 11 preguntas: t título, s para qué sirve, c lo que se ve, ok si ya se puede seguir, boton otro texto del botón ----- */
const BN_PASOS = [
  { t: '¿Cuál es tu objetivo?', s: 'Con esto decido tus repeticiones, descansos y calorías.', ok: r => !!r.objetivo,
    c: () => html`<div class="bn-cuad">${opcionBN('objetivo', 'musculo', 'musculo', 'Ganar músculo', 'Más volumen y forma')}${opcionBN('objetivo', 'grasa', 'grasa', 'Bajar grasa', 'Sin perder músculo')}${
      opcionBN('objetivo', 'fuerza', 'fuerza', 'Ganar fuerza', 'Levantar más peso')}${opcionBN('objetivo', 'condicion', 'condicion', 'Mejorar condición', 'Cansarte menos')}</div>` },
  { t: 'Cuéntame de ti', s: 'La edad y el sexo cambian cuántas calorías gastas.', ok: r => !!r.nombre.trim() && Number(r.edad) >= 14 && Number(r.edad) <= 90 && !!r.sexo,
    c: r => html`<div class="bn-dos"><label>Nombre<input id="bnNombre" autocomplete="given-name" maxlength="20" placeholder="Cómo te digo" value="${r.nombre}" ${ev('input', 'bnTexto', 'nombre', VALOR)}></label>` +
      html`<label class="corta">Edad<input id="bnEdad" type="number" inputmode="numeric" min="14" max="90" placeholder="Años" value="${r.edad}" ${ev('input', 'bnTexto', 'edad', VALOR)}></label></div><p class="bn-aviso" id="bnEdadMsg">${avisoEdad(r)}</p>` +
      html`<div class="bn-sexo">${[['h', 'Hombre'], ['m', 'Mujer']].map(x => html`<button class="bn-op fig-op${r.sexo === x[0] ? ' on' : ''}" aria-pressed="${r.sexo === x[0] ? 'true' : 'false'}" ${on('bnPon', 'sexo', x[0])}>${figuraSvg({ sexo: x[0], grasa: 0.05 })}<b>${x[1]}</b></button>`)}</div>` +
      html`<button class="bn-plano${r.sexo === 'x' ? ' on' : ''}" aria-pressed="${r.sexo === 'x' ? 'true' : 'false'}" ${on('bnPon', 'sexo', 'x')}>Prefiero no decirlo</button>` },
  { t: '¿Cuánto mides y cuánto pesas?', s: 'Tu punto de partida. Desliza las reglas o escribe el número.', ok: r => ['talla', 'peso'].every(k => Number(r[k]) >= REGLAS_BN[k].min && Number(r[k]) <= REGLAS_BN[k].max),
    c: r => html`<div class="bn-viva" id="bnViva">${figuraTalla(r)}</div>${reglaBN('talla', r)}${reglaBN('peso', r)}` },
  { t: '¿Cómo se ve tu cuerpo hoy?', s: 'Elige la figura más parecida a ti. Se queda en tu celular.', ok: r => r.cuerpo !== null,
    c: r => html`<div class="bn-grande">${figuraSvg(figHoy(r))}</div><p class="bn-dato">${r.cuerpo === null ? 'Toca una figura' : html`Cerca de <b>${(PLAN.GRASA[r.sexo] || PLAN.GRASA.x)[r.cuerpo]} %</b> de grasa corporal`}</p>${figuras5('cuerpo', r)}` },
  { t: '¿A dónde quieres llegar?', s: 'Toca la figura que te gustaría tener.', ok: r => r.meta !== null,
    c: r => html`<div class="bn-grande par"><div>${figuraSvg(figHoy(r))}<span>Hoy</span></div>${ICO_FLECHA}<div class="${r.meta === null ? 'falta' : ''}">${figuraSvg(figMeta(r))}<span>Tu meta</span></div></div>${figuras5('meta', r)}${
      r.meta === null ? '' : !adulto(r) ? html`<p class="bn-dato">A tu edad no ponemos peso meta: sigues creciendo.</p>`
        : html`<div class="bn-pmeta"><div><b>Peso meta</b><small>Con esa figura pesarías cerca de ${PLAN.pesoSugerido(bnNum(r))} kg</small></div><div class="bn-paso"><button ${on('bnPesoMeta', -1)} aria-label="Bajar un kilo">−</button><b class="num">${numeroBN(r.pesoMeta)} kg</b><button ${on('bnPesoMeta', 1)} aria-label="Subir un kilo">+</button></div></div>`}` },
  { t: '¿Qué quieres mejorar más?', s: 'Toca hasta 3 zonas. Si quieres todo parejo, sigue sin elegir.', ok: () => true, boton: r => r.zonas.length ? 'Siguiente' : 'Todo parejo',
    c: r => html`<div class="bn-cuerpos">${cuerpoZonas({ sexo: r.sexo, grasa: 0 }, false, r.zonas, 'bnZona')}${cuerpoZonas({ sexo: r.sexo, grasa: 0 }, true, r.zonas, 'bnZona')}</div>${etiquetasBN(ZONAS_META, r.zonas, 'bnZona')}` },
  { t: '¿Cuánto llevas entrenando?', s: 'Define qué ejercicios te pongo y cuántas series.', ok: r => r.exp !== null,
    c: () => html`<div class="bn-filas">${opcionBN('exp', 0, 'exp0', 'Nunca o casi nunca', 'Máquinas y mancuernas para agarrar técnica')}${opcionBN('exp', 1, 'exp1', 'Unos meses', 'Agregamos barra y más series')}${opcionBN('exp', 2, 'exp2', 'Más de un año seguido', 'Más series en los ejercicios grandes')}</div>` },
  { t: '¿Cuándo puedes entrenar?', s: 'Los días que de verdad vas a cumplir.', ok: r => r.dias.length > 0,
    c: r => html`<div class="bn-dias">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<button ${puesto(r.dias.includes(d))} aria-label="${DIAS_LARGOS[d]}" ${on('bnDia', d)}>${DIAS_CORTOS[d]}</button>`)}</div>` +
      html`<p class="bn-dato">${r.dias.length ? html`<b>${r.dias.length} ${r.dias.length === 1 ? 'día' : 'días'}.</b> ${BN_REPARTO[r.dias.length]}` : 'De 3 a 5 días funciona bien para casi todos.'}</p>` +
      html`<h2>¿Cuánto tiempo por día?</h2><div class="bn-mins">${[30, 45, 60, 90].map(m => html`<button ${puesto(r.min === m)} ${on('bnPon', 'min', m)}>${relojBN(m)}<b>${m} min</b></button>`)}</div>` },
  { t: '¿Con qué equipo cuentas?', s: 'Solo te pongo ejercicios que puedas hacer ahí.', ok: r => !!r.equipo,
    c: () => html`<div class="bn-filas">${opcionBN('equipo', 'c', 'eqc', 'Gimnasio completo', 'Barras, máquinas y poleas')}${opcionBN('equipo', 'p', 'eqp', 'Gimnasio pequeño', 'Mancuernas, banco, polea y pocas máquinas')}${opcionBN('equipo', 'm', 'eqm', 'En casa con mancuernas', 'Mancuernas y tu propio peso')}</div>` },
  { t: '¿Te duele algo?', s: 'Toca la zona y cambio los ejercicios que la cargan.', ok: () => true, boton: r => r.molestias.length || r.medico ? 'Siguiente' : 'Nada me duele',
    c: r => html`<div class="bn-cuerpos">${[0, 1].map(v => cuerpoDolor({ sexo: r.sexo, grasa: 0.05 }, v, r.molestias))}</div>${etiquetasBN(PUNTOS_DOLOR, r.molestias, 'bnMolestia')}` +
      html`<button class="bn-check${r.medico ? ' on' : ''}" role="checkbox" aria-checked="${r.medico ? 'true' : 'false'}" ${on('bnPon', 'medico', !r.medico)}><i>${crudo(ICO.check)}</i><span>Tengo un problema del corazón, me mareo o me duele el pecho con esfuerzo, estoy embarazada o me operaron hace poco</span></button>${
        r.medico ? html`<p class="bn-aviso">Consulta a tu médico antes de empezar. Mientras, tu plan sale más suave y sin recortar comida.</p>` : ''}` },
  { t: '¿Cómo es tu día fuera del gimnasio?', s: 'Para afinar tus calorías.', ok: r => r.actividad !== null, boton: () => 'Ver mi plan',
    c: () => html`<div class="bn-filas">${opcionBN('actividad', 0, 'act0', 'Casi siempre sentado', 'Oficina, escuela, manejar')}${opcionBN('actividad', 1, 'act1', 'De pie o caminando', 'Tienda, salón de clases, casa')}${opcionBN('actividad', 2, 'act2', 'Trabajo físico', 'Cargar, construir, campo')}</div>` }
];

/* ----- Abrir, pintar y moverse ----- */
// Lo que contestaste, con tu último peso anotado
function respuestasHoy() {
  if (!enLocal()) {   // con hoja: las respuestas guardadas y el último peso de la hoja
    const p = DATA.perfilPlan, peso = DATA.ultimoPeso || DATA.pesoHoy;
    return Object.assign({}, BN_VACIO, p ? {} : { nombre: DATA.nombre || '', dias: (DATA.dias || []).slice() }, p, Number(peso) > 0 ? { peso: Number(peso) } : {});
  }
  const b = leerLocal(), dias = Object.keys(b.pesos).sort();
  return Object.assign({}, BN_VACIO, b.perfil, dias.length ? { peso: b.pesos[dias[dias.length - 1]] } : {});
}
// v12.7: «Mi configuración inicial» también con hoja. Las respuestas viven en gym_perfil y, con el script 9.3, en la hoja
// (CFG del usuario, para que las vean sus otros celulares). Gana la más reciente (campo f, la hora en que se guardaron)
const perfilGuardado = () => enLocal() ? leerLocal().perfil : DATA && DATA.perfilPlan;
function conPerfilHoja(d) {
  if (enLocal() || !d) return d;
  const mio = LS.get('gym_perfil', null), hoja = d.perfilPlan || null;
  d.perfilPlan = mio && (!hoja || (mio.f || 0) >= (hoja.f || 0)) ? mio : hoja;
  return d;
}
// rehacer: desde «Mi configuración inicial» (parte de tu plan actual, y nada cambia hasta que aceptas el nuevo); solo: las preguntas a cambiar
function abrirInicio(rehacer, solo) {
  const g = LS.get('gym_inicio', null), deAntes = rehacer && perfilGuardado();
  BN = { i: solo ? solo[0] : rehacer || !g ? 0 : g.i, r: JSON.parse(JSON.stringify(deAntes || (rehacer && !enLocal()) ? respuestasHoy() : Object.assign({}, BN_VACIO, g ? g.r : {}))), rehacer: !!rehacer, solo: solo || null };
  cerrarModal();
  ['loading', 'setup', 'app', 'nav'].forEach(x => $(x).classList.add('hide'));
  $('flujo').classList.remove('hide'); document.body.classList.add('en-flujo');
  pintarInicio(true);
}
function cerrarInicio() { BN = null; $('flujo').classList.add('hide'); $('flujo').innerHTML = ''; document.body.classList.remove('en-flujo'); }
function pintarInicio(entra) {
  const n = BN_PASOS.length, fin = BN.i >= n, q = BN_PASOS[BN.i], r = BN.r, osc = temaActual() === 'oscuro', viejo = $('bnCuerpo'), y = viejo ? viejo.scrollTop : 0;
  // Al cambiar una sola respuesta, el avance es de esas preguntas y el plan
  const total = BN.solo ? BN.solo.length + 1 : n, paso = BN.solo ? (fin ? total : BN.solo.indexOf(BN.i) + 1) : Math.min(BN.i + 1, n);
  $('flujo').innerHTML = html`<header class="bn-top">${BN.i || BN.rehacer ? html`<button class="bn-ico" ${on('bnAtras')} aria-label="Atrás">${ICO_ATRAS}</button>` : html`<span class="bn-ico"></span>`}` +
    html`<div class="bn-av" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${paso}"><i style="width:${paso / total * 100}%"></i></div>` +
    html`<button class="bn-ico" ${on('bnTema')} aria-label="${osc ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}">${osc ? ICO_SOL : ICO_LUNA}</button></header>` +
    html`<main class="bn-cuerpo${entra ? ' entra' : ''}" id="bnCuerpo">${fin ? crudo(planListo(bnNum(r))) : html`<h1 tabindex="-1" id="bnTit">${q.t}</h1><p class="bn-sub">${q.s}</p>${crudo(q.c(r))}${
      BN.i === 0 && !BN.rehacer ? html`<button class="bn-plano" ${on('bnConHoja')}>Ya uso Gym con una hoja de Google</button><button class="bn-plano" ${on('bnRestaurar')}>Tengo una copia de mis datos</button>` : ''}`}</main>` +
    html`<footer class="bn-pie"><button class="bn-sig" id="bnSig" ${fin ? on('bnTerminar') : on('bnSiguiente')}${fin || q.ok(r) ? '' : ' disabled'}>${fin ? BN.rehacer ? 'Usar este plan' : 'Empezar a entrenar' : BN.solo && BN.i === BN.solo[BN.solo.length - 1] ? 'Ver mi plan nuevo' : q.boton ? q.boton(r) : 'Siguiente'}</button></footer>`;
  if (entra) $('bnTit').focus({ preventScroll: true }); else $('bnCuerpo').scrollTop = y;
  activarReglas();
}
function bnGuardar() { if (!BN.rehacer) LS.set('gym_inicio', { i: BN.i, r: BN.r }); }
function bnSiguiente() { if (!BN_PASOS[BN.i].ok(BN.r)) return; BN.i = !BN.solo ? BN.i + 1 : BN.solo[BN.solo.indexOf(BN.i) + 1] || BN_PASOS.length; $('toast').className = 'toast'; bnGuardar(); hap('tecla'); pintarInicio(true); }
function bnAtras() {
  const s = BN.solo, primera = BN.i === (s ? s[0] : 0);
  if (primera) { const deAjustes = BN.rehacer; cerrarInicio(); pintarTodo(); if (deAjustes) { if (perfilGuardado()) abrirConfigInicial(); else abrirAjustes(); } return; }
  BN.i = !s ? BN.i - 1 : BN.i >= BN_PASOS.length ? s[s.length - 1] : s[s.indexOf(BN.i) - 1]; bnGuardar(); pintarInicio(true);
}
// El peso meta se vuelve a proponer cuando cambia algo de lo que depende
function bnProponer() { const r = BN.r; if (r.cuerpo !== null && r.meta !== null && Number(r.peso) && Number(r.talla)) r.pesoMeta = PLAN.pesoSugerido(bnNum(r)); }
function bnPon(k, v) {
  BN.r[k] = v;
  if (['objetivo', 'sexo', 'cuerpo', 'meta', 'exp'].includes(k)) bnProponer();
  bnGuardar(); hap('tecla'); pintarInicio();
}
function bnBoton() { $('bnSig').disabled = !BN_PASOS[BN.i].ok(BN.r); }
function bnTexto(k, v) { BN.r[k] = v; $('bnEdadMsg').textContent = avisoEdad(BN.r); bnGuardar(); bnBoton(); }
function bnAlternar(k, v) { const l = BN.r[k]; BN.r[k] = l.includes(v) ? l.filter(x => x !== v) : l.concat([v]); bnGuardar(); hap('tecla'); pintarInicio(); }
function bnZona(k) {
  if (!BN.r.zonas.includes(k) && BN.r.zonas.length >= 3) return toast('Elige máximo 3: así sí se nota la diferencia');
  bnAlternar('zonas', k);
}
function bnMolestia(k) { bnAlternar('molestias', k); }
function bnDia(d) {
  if (!BN.r.dias.includes(d) && BN.r.dias.length >= 6) return toast('Deja al menos un día para descansar');
  bnAlternar('dias', d);
}
function bnPesoMeta(d) {
  const r = BN.r, min = PLAN.pesoMinimo(Number(r.talla));
  if (d < 0 && r.pesoMeta + d < min) return toast('Menos de ' + min + ' kg no es saludable para tu estatura');
  r.pesoMeta = Math.min(200, r.pesoMeta + d); bnGuardar(); pintarInicio();
}
function bnTema() { LS.set('gym_tema', temaActual() === 'oscuro' ? 'claro' : 'oscuro'); aplicarTema(); pintarInicio(); }
function bnConHoja() { cerrarInicio(); corregirConfig(); }
function salirDeConfig() { $('setup').classList.add('hide'); if (DATA) pintarTodo(); else abrirInicio(); }
// Ajustes › Apariencia, y conectar una hoja cuando usas la app sin ella
function elegirTema(t) { LS.set('gym_tema', t); aplicarTema(); hap('tecla'); abrirAjustes(); }
function conectarHoja() { cerrarModal(); corregirConfig(); }

/* ----- Reglas ----- */
function bnMedida(k, v) {
  BN.r[k] = v; bnBoton();
  if (!BN_PASOS[BN.i].ok(BN.r)) return;
  bnProponer(); $('bnViva').innerHTML = html`${figuraTalla(BN.r)}`; bnGuardar();
}
function bnNumero(k, v) {
  const q = REGLAS_BN[k], n = Number(v), el = /** @type {any} */ (document.querySelector('[data-regla="' + k + '"]'));
  bnMedida(k, v === '' ? '' : n);
  if (n >= q.min && n <= q.max) { el.quieta = Date.now() + 250; el.scrollLeft = (n - q.min) / q.paso * 9; }
}
function activarReglas() {
  document.querySelectorAll('[data-regla]').forEach(x => {
    const el = /** @type {any} */ (x), k = el.dataset.regla;
    seguirRegla(el, Object.assign({ px: 9 }, REGLAS_BN[k]), () => BN ? BN.r[k] : '', v => { $('bn_' + k).value = v; bnMedida(k, v); });
  });
}

/* ----- Tu plan ----- */
function cuandoLlegas(semanas) {
  const k = sumarDias(hoy(), semanas * 7);
  return 'Hacia ' + MESES_BN[Number(k.slice(5, 7)) - 1] + (k.slice(0, 4) !== hoy().slice(0, 4) ? ' de ' + k.slice(0, 4) : '');
}
function planListo(r) {
  const m = PLAN.metas(r), u = PLAN.rutina(r), cambia = adulto(r) && !r.medico && !!m.semanas, dia = d => u.semana.find(x => x.dia === d);
  const camino = cambia ? html`<b>${m.semanas > 78 ? 'Más de año y medio' : cuandoLlegas(m.semanas)}</b><span>${m.dif < 0 ? 'Bajas' : 'Subes'} cerca de ${numeroBN(m.porSemana, 2)} kg por semana</span>`
    : html`<b>${r.objetivo === 'condicion' ? 'Paso a paso' : 'Sin prisa'}</b><span>Lo importante es cumplir tus días</span>`;
  return html`<h1 tabindex="-1" id="bnTit">${r.nombre.trim()}, este es tu plan</h1>${r.medico ? html`<p class="bn-aviso">Enséñaselo a tu médico antes de empezar.</p>` : ''}` +
    html`<section class="bn-ruta"><div>${figuraSvg(figHoy(r))}<b class="num">${numeroBN(r.peso)} kg</b><span>Hoy</span></div><div class="bn-linea"><i></i><p>${camino}</p></div>` +
    html`<div>${figuraSvg(figMeta(r))}<b class="num">${cambia ? numeroBN(r.pesoMeta) + ' kg' : 'Más fuerte'}</b><span>Tu meta</span></div></section>` +
    html`<section><h2>Lo que comes al día</h2><div class="bn-kcal"><div><b class="num">${numeroBN(m.k, 0)}</b><span>calorías</span></div><div><b class="num">${m.p} g</b><span>proteína</span></div></div><p class="bn-nota">${m.porque}. Es una estimación para empezar.</p></section>` +
    html`<section><h2>Tu semana</h2><div class="bn-sem">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<div class="${dia(d) ? 'on' : ''}"><b>${DIAS_CORTOS[d]}</b><span>${dia(d) ? dia(d).sesion : ''}</span></div>`)}</div>${
      u.sesiones.map((s, i) => html`<details class="bn-ses"${i ? '' : ' open'}><summary><b>${s.nombre}</b><span>${s.ejercicios.length} ejercicios, ${s.min} min</span></summary><ul>${
        s.ejercicios.map(x => html`<li><span>${x.ejercicio}</span><b class="num">${x.series} × ${x.min}–${x.max}${x.ejercicio === 'Plancha' ? ' s' : ''}</b></li>`)}</ul></details>`)}${
      u.sin.length ? html`<p class="bn-nota">Por tus molestias quité: ${u.sin.map(t => BN_QUITADO[t] || t).join(', ')}.</p>` : ''}${
      enLocal() ? '' : html`<p class="bn-nota">Con tu hoja, cada día uso los ejercicios de tu Catálogo: los de este plan que no tengas, los cambio por uno tuyo del mismo grupo. Lo que ya anotaste no se toca.</p>`}</section>` +
    html`<section><h2>Tu primer mes</h2><p class="bn-mes"><b>Completa ${m.mes.meta} de ${m.mes.total} entrenamientos</b> y encuentra tu peso de trabajo en cada ejercicio. Sumar días importa más que cargar mucho.</p></section>`;
}
// Con hoja: se guardan las respuestas, los días y las metas; la rutina de cada día sale de ellas (sugeridaDia) con tus ejercicios
function bnTerminarHoja() {
  const r = bnNum(BN.r), antes = DATA.perfilPlan, m = PLAN.metas(r);
  r.nombre = r.nombre.trim(); r.f = Date.now();
  LS.set('gym_perfil', r); DATA.perfilPlan = r;
  DATA.dias = r.dias.slice(); DATA.metaProteina = m.p; LS.set('gym_data', DATA);
  encolar('saveConfig', [{ perfilPlan: r, dias: r.dias, metaProteina: m.p }], 'cfg-perfil');
  setAjuste('flujoDia', true);
  if (!antes || antes.exp !== r.exp) setAjuste('sencillo', r.exp === 0);
  if (!antes || antes.objetivo !== r.objetivo) setAjuste('descanso', { fuerza: 180, musculo: 120, grasa: 90 }[r.objetivo] || 60);
  const hoyVa = rutinaHoy();
  if (hoyVa && hoyVa.empezada) { hoyVa.meta = Math.max(1, sugeridaDia(hoyVa.tipo, hoyVa.zonas).length); guardarRutina(hoyVa); } else LS.del('gym_rut_' + hoy());
  const c = nutCfg(); c.metas = { k: m.k, c: m.c, f: m.f, fib: m.fib }; guardarNut(c);
  cerrarInicio(); pintarTodo(); toast('Listo: tu plan quedó con tus nuevas respuestas');
}
function bnTerminar() {
  if (!enLocal() && BN.rehacer) return bnTerminarHoja();
  const b = leerLocal(), r = bnNum(BN.r), antes = b.perfil, pesoAntes = antes ? respuestasHoy().peso : null, m = PLAN.metas(r);
  r.nombre = r.nombre.trim();
  b.perfil = r; b.inicio = b.inicio || hoy(); b.bloques = {}; b.cambios = {};
  if (!antes || Number(pesoAntes) !== r.peso) b.pesos[hoy()] = r.peso;
  b.cfg.metaProteina = m.p; b.cfg.dias = r.dias;
  try { guardarLocal(b); } catch (e) { return toast('Tu celular no tiene espacio para guardar el plan'); }
  LS.set('gym_inicio', { i: 0, r: r });
  API = 'local'; KEY = 'local'; LS.set('gym_api', API); LS.set('gym_key', KEY);
  LS.set('gym_bienvenida', true); LS.set('gym_tour', true); LS.del('gym_peso_' + hoy());
  // Tus ejercicios salen arriba, en el orden del plan
  const mis = {};
  PLAN.rutina(r).sesiones.forEach(s => s.ejercicios.forEach(x => {
    const g = PLAN.diaDe(PLAN.CATALOGO.find(e => e.ejercicio === x.ejercicio)), n = g + ': ' + x.ejercicio;
    mis[g] = mis[g] || { orden: [], quitados: [] }; if (!mis[g].orden.includes(n)) mis[g].orden.push(n);
  }));
  LS.set('gym_mis', mis);
  if (!antes) setAjuste('flujoDia', true);   // cada día empieza con «¿Qué vamos a entrenar hoy?» (hoy.js)
  setAjuste('ruta', false); // Lo que moviste a mano en Ajustes se queda, salvo que cambies la respuesta de la que sale
  if (!antes || antes.exp !== r.exp) setAjuste('sencillo', r.exp === 0);
  if (!antes || antes.objetivo !== r.objetivo) setAjuste('descanso', { fuerza: 180, musculo: 120, grasa: 90 }[r.objetivo] || 60);
  DATA = datosLocales(); LS.set('gym_data', DATA);
  // Si ya ibas a medio entrenamiento, tu rutina de hoy sigue; solo cambia cuánto pide tu objetivo
  const hoyVa = rutinaHoy();
  if (hoyVa && hoyVa.empezada) { hoyVa.meta = Math.max(1, sugeridaDia(hoyVa.tipo, hoyVa.zonas).length); guardarRutina(hoyVa); } else LS.del('gym_rut_' + hoy());
  const c = nutCfg(); c.metas = { k: m.k, c: m.c, f: m.f, fib: m.fib }; guardarNut(c);
  location.reload();
}

/* ----- Ajustes › Mi configuración inicial: todo lo que contestaste; se cambia una respuesta o se vuelve a empezar ----- */
const OBJETIVOS_BN = { musculo: 'Ganar músculo', grasa: 'Bajar grasa', fuerza: 'Ganar fuerza', condicion: 'Mejorar condición' };
function abrirConfigInicial() {
  const r = respuestasHoy(), lista = (l, nombres, nada) => l.length ? l.map((k, i) => i ? nombres[k][0].toLowerCase() : nombres[k][0]).join(', ') : nada;
  const fila = (pasos, t, v) => html`<button class="conf-fila" ${on('abrirInicio', true, pasos)}><span><small>${t}</small><b>${v}</b></span>${ICO_IR}</button>`;
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">Mi configuración inicial</div><button class="cerrar" ${on('abrirAjustes')} aria-label="Volver a Ajustes">${ICO_ATRAS}</button></div>` +
    html`<p class="conf-nota">Toca lo que quieras cambiar y te armo el plan otra vez. Tus entrenamientos guardados no se borran.</p>` +
    html`<div class="conf-lista"><button class="conf-fila conf-obj" ${on('abrirInicio', true, [0, 4])}><span><small>Tu objetivo</small><b>${OBJETIVOS_BN[r.objetivo] || 'Sin elegir'}</b></span>${ICO_IR}</button>${[
      fila([1], 'Tus datos', r.nombre + ', ' + r.edad + ' años'),
      fila([2], 'Estatura y peso', r.talla + ' cm, ' + numeroBN(Number(r.peso)) + ' kg'),
      fila([3, 4], 'Tu cuerpo hoy y tu meta', adulto(r) && r.pesoMeta ? 'Llegar a ' + numeroBN(r.pesoMeta) + ' kg' : 'Más fuerte'),
      fila([5], 'Lo que quieres mejorar', lista(r.zonas, ZONAS_META, 'Todo parejo')),
      fila([6], 'Experiencia', ['Nunca o casi nunca', 'Unos meses', 'Más de un año seguido'][r.exp] || ''),
      fila([7], 'Días y tiempo', [1, 2, 3, 4, 5, 6, 0].filter(d => r.dias.includes(d)).map(d => DIAS_CORTOS[d]).join(', ') + ' (' + r.min + ' min)'),
      fila([8], 'Equipo', { c: 'Gimnasio completo', p: 'Gimnasio pequeño', m: 'En casa con mancuernas' }[r.equipo] || ''),
      fila([9], 'Molestias', lista(r.molestias, PUNTOS_DOLOR, 'Nada me duele') + (r.medico ? ' (con indicación médica)' : '')),
      fila([10], 'Tu día fuera del gimnasio', ['Casi siempre sentado', 'De pie o caminando', 'Trabajo físico'][r.actividad] || '')]}</div>` +
    html`<button class="btn block conf-todo" ${on('abrirInicio', true)}>Volver a contestar todo</button>`;
  abrirModal('completa'); $('sheet').scrollTop = 0;
}
