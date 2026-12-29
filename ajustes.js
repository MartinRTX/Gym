// Bienvenida, Ajustes y diagnóstico del APK
// (Parte de la app: se carga después de ruta.js; ver el orden en index.html)

/* ===================== BIENVENIDA (una sola vez, para quien no es el dueño) ===================== */
let BV = null;
function abrirBienvenida() {
  if (BV_POSPUESTA || sesionActiva() || $('modal').classList.contains('show')) return;
  if (!BV) BV = { peso: '', dias: (DATA.dias || [1, 2, 3, 4, 5]).slice(), km: 0, fecha: '' };
  const meta = BV.peso ? Math.round(Number(BV.peso) * 1.6 / 5) * 5 : null;
  $('sheet').innerHTML = html`<div class="bv"><div class="t2">¡Bienvenido, ${DATA.nombre || ''}!</div>` +
    html`<div class="muted" style="margin-top:4px">3 datos y listo: con esto ajusto tu meta de proteína y tus avisos.</div>` +
    html`<label>1. Tu peso (kg)</label><input type="number" inputmode="decimal" step="0.1" id="bvPeso" placeholder="Ej. 72" value="${BV.peso}" ${ev('input', 'bvPeso', VALOR)}>` +
    html`<div class="muted" id="bvMeta" style="margin-top:6px">${textoMetaBV(meta)}</div>` +
    html`<label>2. ¿Qué días entrenas?</label><div class="muted">Esos días te llega el aviso a las 5:00 am.</div><div class="dias">${
      [1, 2, 3, 4, 5, 6, 0].map(d => html`<button class="${BV.dias.includes(d) ? 'on' : ''}" ${on('bvDia', d)}>${DIAS_CORTOS[d]}</button>`)}</div>` +
    html`<label>3. ¿Tienes alguna carrera?</label><div class="pills" style="display:grid;grid-template-columns:repeat(4,1fr);margin:0">${
      [[0, 'No'], [5, '5 km'], [10, '10 km'], [21, '21 km']].map(x => html`<button class="${BV.km === x[0] ? 'on' : ''}" ${on('bvKm', x[0])}>${x[1]}</button>`)}</div>` +
    (BV.km ? html`<input type="date" id="bvFecha" aria-label="Fecha de la carrera" min="${hoy()}" value="${BV.fecha}" ${ev('change', 'bvFecha', VALOR)}>` : '') +
    html`<label>4. ¿Ya sabes usar las máquinas del gym?</label><div class="pills" style="display:grid;grid-template-columns:1fr 1fr;margin:0">${
      [[false, 'Sí, ya sé'], [true, 'Soy nuevo']].map(x => html`<button class="${!!BV.sencillo === x[0] ? 'on' : ''}" ${on('bvSencillo', x[0])}>${x[1]}</button>`)}</div>` +
    (BV.sencillo ? html`<div class="muted" style="margin-top:6px">Te pongo el modo sencillo: te digo qué hacer paso a paso. Lo quitas en Ajustes.</div>` : '') +
    html`<div class="acts"><button class="btn ghost" ${on('posponerBienvenida')}>Ahora no</button><button class="btn" ${on('guardarBienvenida')}>Listo</button></div></div>`;
  abrirModal();
}
function bvToggle(lista, d) { return lista.includes(d) ? lista.filter(x => x !== d) : lista.concat([d]).sort(); }
// La meta de proteína que sale de tu peso (o la invitación a ponerlo)
const textoMetaBV = m => m ? html`Tu meta de proteína: <b style="color:var(--text)">${m} g al día</b>` : 'Con tu peso calculo tu meta de proteína.';
function bvMeta() {
  const m = Number(BV.peso) >= 30 ? Math.round(Number(BV.peso) * 1.6 / 5) * 5 : null;
  $('bvMeta').innerHTML = html`${textoMetaBV(m)}`;
}
function guardarBienvenida() {
  const p = Number(BV.peso);
  if (!(p >= 30 && p <= 250)) return toast('Pon tu peso en kg');
  if (!BV.dias.length) return toast('Elige al menos un día');
  if (BV.km && !BV.fecha) return toast('Elige la fecha de tu carrera');
  const cfg = { metaProteina: Math.round(p * 1.6 / 5) * 5, dias: BV.dias, perfil: true };
  cfg.carrera = BV.km ? { fecha: BV.fecha, km: BV.km, nombre: BV.km === 21 ? 'medio maratón' : BV.km + 'K' } : null;
  Object.assign(DATA, { metaProteina: cfg.metaProteina, dias: cfg.dias, perfil: true, carrera: cfg.carrera });
  LS.set('gym_data', DATA); LS.set('gym_bienvenida', true);
  setAjuste('sencillo', !!BV.sencillo); aplicarSencillo();
  encolar('saveConfig', [cfg], 'cfg-bienvenida');
  cerrarModal(); hap('ok');
  toast('¡Listo! Meta de proteína: ' + cfg.metaProteina + ' g');
  pintarTab(); setTimeout(tourSiToca, 900);
  setTimeout(() => enviar().then(actualizar), 1500);
}

/* ===================== AJUSTES ===================== */
// v12.5: en grupos, sin íconos ni colores. Un renglón por cosa y, solo si hace falta, una línea corta abajo
// Flecha de «abre otra pantalla»: de línea y gris
const ICO_IR = crudo('<svg class="aj-ir" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
const ajTxt = (txt, sub) => html`<span class="txt"><b>${txt}</b>${sub ? html`<small>${sub}</small>` : ''}</span>`;
// Renglón que abre otra pantalla (o hace algo): todo el renglón es el botón; "valor" va a la derecha
const ajIr = (txt, sub, valor, accion, clase) => html`<button class="opt aj-fila${clase ? ' ' + clase : ''}" ${accion}>${ajTxt(txt, sub)}${valor ? html`<em>${valor}</em>` : ''}${ICO_IR}</button>`;
const ajTog = (k, d, txt, sub) => html`<div class="opt aj-fila">${ajTxt(txt, sub)}<button class="tog${ajuste(k, d) ? ' on' : ''}" role="switch" aria-checked="${ajuste(k, d) ? 'true' : 'false'}" ${on('toggleAjuste', String(k), d)} aria-label="${txt}"></button></div>`;
// Un aviso con su hora (v13.3): la hora se ve solo si está prendido
const campoHora = (k, txt) => html`<input type="time" class="aj-hora" value="${horaAviso(k)}" aria-label="Hora de: ${txt}" ${ev('change', 'cambiarHora', k, VALOR)}>`;
const ajAviso = (k, txt, sub) => html`<div class="opt aj-fila">${ajTxt(txt, sub)}${ajuste(k, true) ? campoHora(k, txt) : ''}<button class="tog${ajuste(k, true) ? ' on' : ''}" role="switch" aria-checked="${ajuste(k, true) ? 'true' : 'false'}" ${on('toggleAjuste', k, true)} aria-label="${txt}"></button></div>`;
const ajInfo = (txt, sub, fin) => html`<div class="opt aj-fila">${ajTxt(txt, sub)}${fin || ''}</div>`;
// Opciones lado a lado (unidad, apariencia, descanso…): la elegida se marca sin color
const ajSeg = (txt, sub, ops, actual, accion, n) => html`<div class="opt aj-fila aj-col">${ajTxt(txt, sub)}<div class="aj-seg" role="group" aria-label="${txt}" style="grid-template-columns:repeat(${n || ops.length},1fr)">${
  ops.map(x => html`<button class="${String(x[0]) === String(actual) ? 'on' : ''}" aria-pressed="${String(x[0]) === String(actual) ? 'true' : 'false'}" ${on(accion, x[0])}>${x[1]}</button>`)}</div></div>`;
const ajPaso = (accion, d, valor, que) => html`<div class="aj-paso"><button ${on(accion, -d)} aria-label="Bajar ${que}">−</button><span class="num">${valor}</span><button ${on(accion, d)} aria-label="Subir ${que}">+</button></div>`;
const ajGrupo = (titulo, filas) => { const l = filas.filter(Boolean); return l.length ? html`<section class="aj-grupo"><h3>${titulo}</h3><div class="aj-lista">${l}</div></section>` : ''; };
const AJ_DIAS = [1, 2, 3, 4, 5, 6, 0];
function abrirAjustes() {
  if (!DATA) return;
  const yaAbierto = !!document.querySelector('#sheet .aj2'), y = $('sheet').scrollTop;
  const c = DATA.carrera, mem = (DATA.memoria || []).length, fallas = LS.get('gym_jserr', []).length + LS.get('gym_errores', []).length;
  const perfil = perfilGuardado(), U = unidadPref() || 'kg';
  const avisos = [
    !scriptAlDia() ? ajInfo('Actualiza tu script a la ' + SCRIPT_ESPERADO, 'Tu hoja tiene la ' + (DATA.scriptVersion || 'anterior a la 7.4') + '. La app funciona, pero sin lo nuevo del script.')
      : !motorAlDia() && !enLocal() ? ajInfo('Actualiza Progresion.gs en tu script', 'Mientras, la app calcula sola la sugerencia de cada ejercicio.') : '',
    NATIVO && APK_OK === false ? ajInfo('Instala el APK nuevo', 'El tuyo es anterior a la 7.5. Instálalo encima, sin desinstalar.') : '',
    NATIVO && APK_OK && !apkSoloPeso() ? ajInfo('Instala el APK nuevo', 'Ahora Health Connect solo lee el peso de tu báscula. Instálalo encima, sin desinstalar.') : ''
  ].filter(Boolean);
  const html1 = html`<div class="aj2"><div class="row between ajhead"><div class="t2">Ajustes</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    (avisos.length ? html`<div class="aj-lista aviso-script">${avisos}</div>` : '') +
    ajGrupo('Tu plan', [
      perfil ? ajIr('Mi configuración inicial', OBJETIVOS_BN[perfil.objetivo] + ' · ' + perfil.dias.length + ' días · ' + perfil.min + ' min', '', on('abrirConfigInicial'), 'conf-obj')
        : !enLocal() ? ajIr('Mi configuración inicial', 'Contesta las preguntas y tu rutina de cada día sale de ellas', 'Empezar', on('abrirInicio', true), 'conf-obj') : '',
      html`<div class="opt aj-fila aj-col">${ajTxt(enLocal() ? 'Días de gym' : 'Días de aviso', enLocal() ? 'Los demás días te marca descanso' : 'Esos días te llega a las 5 am lo que toca')}<div class="dias">${
        AJ_DIAS.map(d => html`<button class="${(DATA.dias || []).includes(d) ? 'on' : ''}" aria-pressed="${(DATA.dias || []).includes(d) ? 'true' : 'false'}" ${on('cambiarDias', d)}>${DIAS_CORTOS[d]}</button>`)}</div></div>`,
      ajInfo('Meta de proteína', 'Unos 1.6 a 2 g por kilo', ajPaso('cambiarMeta', 5, metaProt() + ' g', 'la meta de proteína')),
      ajInfo('Meta de cintura', DATA.cuerpo && DATA.cuerpo.actual ? 'Hoy: ' + DATA.cuerpo.actual + ' cm' : 'A la altura del ombligo',
        DATA.cuerpo && DATA.cuerpo.meta ? ajPaso('cambiarMetaCintura', 0.5, DATA.cuerpo.meta + ' cm', 'la meta de cintura') : html`<button class="aj-btn" ${on('cambiarMetaCintura', 0)}>Poner</button>`),
      ajSeg('Objetivo de músculo', FOCOS[focoMus()][1], Object.keys(FOCOS).map(f => [f, FOCOS[f][0]]), focoMus(), 'setFoco')
    ]) +
    ajGrupo('General', [
      ajSeg('Unidad de peso', 'La otra se ve chica al lado', [['kg', 'kg'], ['lb', 'lb']], U, 'cambiarUnidad'),
      ajSeg('Apariencia', '', [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']], temaElegido(), 'elegirTema'),
      ajIr('Color de énfasis', 'Botones, gráficas y lo elegido', html`<i class="cl-mini"></i>`, on('abrirColor'))
    ]) +
    ajGrupo('Entrenamiento', [
      ajTog('flujoDia', enLocal(), 'Elegir qué entreno cada día', 'Te pregunta al abrir y arma la rutina'),
      ajSeg('Descanso entre series', '', DESCANSOS.map(s => [s, mmss(s)]), ajuste('descanso', 90), 'elegirDescanso'),
      ajTog('autoDescanso', false, 'Empezar el descanso solo', 'Al marcar una serie'),
      ajTog('calentamiento', true, 'Calentamiento automático', 'En los ejercicios básicos'),
      ajTog('pesoInicio', true, 'Peso para empezar', 'En ejercicios nuevos, según los que ya haces'),
      ajTog('animaciones', true, 'Animación de cada ejercicio', ''),
      ajTog('sencillo', false, 'Modo sencillo', 'Menos pantallas, para quien empieza'),
      ajTog('pantalla', true, 'Pantalla encendida al entrenar', ''),
      ajTog('ruta', true, 'Ruta de hoy', 'Qué zona te falta en la semana'),
      ajIr('Carrera', 'Plan de trote de 6 semanas', c ? c.km + ' km, ' + diaCorto(c.fecha) : 'Ninguna', on('abrirCarrera'))
    ]) +
    ajGrupo('Avisos', [
      ajTog('reloj', NATIVO, 'Fin del descanso', NATIVO ? 'Con vibración, aunque bloquees la pantalla' : 'Solo con la app abierta'),
      ajAviso('avisoProt', 'Proteína', 'Cuánto llevas y qué te falta'),
      ajAviso('avisoKcal', 'Calorías', 'Solo si te faltan o te pasaste'),
      NATIVO ? ajAviso('avisoPeso', 'Pesarte', 'Solo si ese día no te has pesado') : '',
      NATIVO ? ajInfo('Medir tu cintura', 'Los domingos', campoHora('avisoCintura', 'Medir tu cintura')) : '',
      garminListo() ? ajAviso('avisoPasos', 'Pasos', 'Lunes a viernes, con los pasos de tu reloj') : '',
      garminListo() && ajuste('avisoPasos', true) ? ajInfo('Meta de pasos', '', ajPaso('cambiarMetaPasos', 500, META_PASOS().toLocaleString('es-MX'), 'la meta de pasos')) : '',
      NATIVO && garminListo() ? ajAviso('avisoDormir', 'A dormir', 'Mientras duermas menos de 7 h') : '',
      NATIVO && garminListo() ? ajAviso('avisoSemReloj', 'Tu semana del reloj', 'Los domingos') : ''
    ]) +
    ajGrupo('Inteligencia artificial', [
      enLocal() ? ajIr('Conexión', 'Gemini o Claude, con tu clave', claveIA() ? PROVEEDORES_IA[provIA()].nombre : 'Conectar', on('abrirIA', false)) : '',
      ajTog('iaPlan', true, 'Foco del día', 'Una idea para la sesión según cómo vienes'),
      ajTog('iaSerie', false, 'La IA revisa cada serie', 'Apagado, decide el motor al instante'),
      mem ? ajIr('Lo que aprendió de ti', '', plural(mem, 'cosa', 'cosas'), on('abrirMemoria')) : ajInfo('Lo que aprendió de ti', 'Nada todavía')
    ]) +
    ajGrupo('Conexiones', [
      ajIr('Reloj Garmin', '', garminListo() ? 'Conectado' : 'Conectar', on('abrirGarmin')),
      NATIVO ? ajTog('salud', false, 'Peso de la báscula', 'Lo lee de ' + appBascula() + ' con Health Connect') : '',
      enLocal() ? ajIr('Hoja de Google', 'Para quien ya usa Gym con su hoja', 'Conectar', on('conectarHoja'))
        : html`<a class="opt aj-fila hoja" href="${urlSegura(DATA.resumen.sheetUrl)}" target="_blank" rel="noopener">${ajTxt('Abrir mi hoja de Google', '')}${ICO_IR}</a>`,
      NATIVO || enLocal() ? '' : ajIr('Pasar a la app (APK)', 'Copia tu link y pégalo en la app', 'Copiar', on('copiarLinkConfig'))
    ]) +
    ajGrupo('Ayuda y datos', [
      ajIr('Tour de la app', '4 pasos', '', on('iniciarTour')),
      NATIVO ? ajInfo('Widgets', 'Mantén presionada la pantalla de inicio › Widgets › Gym') : '',
      NATIVO ? ajIr('Diagnóstico', 'Si no llega tu peso o un widget no responde', '', on('abrirDiagnostico')) : '',
      ajIr('Respaldo', 'Descarga lo que hay en este celular', '', on('descargarRespaldo')),
      fallas ? ajIr('Lo que falló', '', String(fallas), on('abrirFallas')) : ajInfo('Lo que falló', 'Nada últimamente')
    ]) +
    html`<p class="aj-ver">Gym ${VERSION_APP}${NATIVO ? ' (app)' : ''}${DATA.nombre ? ' · ' + DATA.nombre : ''}</p></div>`;
  $('sheet').innerHTML = html1;
  abrirModal('completa');
  if (yaAbierto) $('sheet').scrollTop = y;
}
// La carrera, en su propia pantalla: fecha y distancia
function abrirCarrera() {
  const c = DATA.carrera;
  $('sheet').innerHTML = html`<div class="aj2"><div class="row between ajhead"><div class="t2">Carrera</div><button class="cerrar" ${on('abrirAjustes')} aria-label="Volver a Ajustes">${ICO_ATRAS}</button></div>` +
    html`<p class="conf-nota">Con una carrera activas tu plan de 6 semanas en la pestaña Trote.</p><div class="aj-lista">` +
    html`<label class="opt aj-fila aj-col">${ajTxt('Fecha', '')}<input type="date" id="carFecha" class="campo" aria-label="Fecha de la carrera" min="${hoy()}" value="${c ? c.fecha : ''}"></label>` +
    html`<div class="opt aj-fila aj-col">${ajTxt('Distancia', '')}<div class="aj-seg" role="group" aria-label="Distancia" style="grid-template-columns:repeat(4,1fr)">${
      [5, 10, 21].map(k => html`<button class="${c && c.km === k ? 'on' : ''}" ${on('guardarCarrera', k)}>${k} km</button>`)}<button class="${c ? '' : 'on'}" ${on('guardarCarrera', 0)}>Ninguna</button></div></div></div></div>`;
  abrirModal('completa');
}
// Lo que falló: errores de la app y datos que la hoja no aceptó (los de la app también se mandan solos a tu hoja, pestaña Errores)
function abrirFallas(borrar) {
  const js = LS.get('gym_jserr', []).slice().reverse().map(x => ({ cuando: x.ts || x.dia, msg: x.msg, donde: x.donde }));
  const hoja = LS.get('gym_errores', []).slice().reverse().map(x => ({ cuando: x.cuando, msg: (x.que ? x.que + ': ' : '') + x.msg, donde: 'La hoja no lo aceptó' }));
  const l = hoja.concat(js).slice(0, 25), fecha = c => { const d = new Date(c); return isNaN(d.getTime()) ? String(c || '') : ddmm(claveDia(d)) + (String(c).length > 10 ? ' ' + horaTexto(d) : ''); };
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Lo que falló</div><button class="btn ghost sm" ${on('abrirAjustes')}>←</button></div>
    <div class="muted" style="margin:4px 0 10px">Lo más reciente arriba. Los errores de la app también llegan a tu hoja (pestaña Errores); si algo se repite, mándale captura a tu coach.</div>
    ${l.length ? l.map(x => html`<div class="falla"><b>${fecha(x.cuando)}</b> ${x.msg}${x.donde ? html`<small>${x.donde}</small>` : ''}</div>`) : html`<div class="muted">Nada por aquí.</div>`}
    ${!l.length ? '' : borrar
      ? html`<div class="muted" style="margin-top:10px">¿Borrar la lista de este celular? (lo de tu hoja se queda)</div><div class="acts"><button class="btn ghost" ${on('abrirFallas')}>No</button><button class="btn" ${on('borrarFallas')}>Sí, borrar</button></div>`
      : html`<div class="acts"><button class="btn ghost" ${on('abrirFallas', true)}>Borrar la lista</button></div>`}`;
}
async function toggleAjuste(k, d) {
  const nuevo = !ajuste(k, d);
  if (k === 'reloj' && nuevo && NATIVO) {
    await nativo('LocalNotifications', 'requestPermissions');
    const ex = await nativo('LocalNotifications', 'checkExactNotificationSetting');
    if (ex && ex.exact_alarm && ex.exact_alarm !== 'granted') { toast('Activa "Alarmas y recordatorios" para que el aviso sea puntual'); await nativo('LocalNotifications', 'changeExactNotificationSetting'); }
  } else if (k === 'reloj' && nuevo) {
    if (!('Notification' in window)) return toast('Este navegador no permite notificaciones');
    const p = await Notification.requestPermission();
    if (p !== 'granted') return toast('Necesito permiso de notificaciones para avisarte');
  }
  if ((k === 'avisoProt' || k === 'avisoKcal' || k === 'avisoPasos' || k === 'avisoPeso') && nuevo && NATIVO) await nativo('LocalNotifications', 'requestPermissions');
  if (k === 'salud' && nuevo && !(await conectarSalud())) return abrirAjustes();
  setAjuste(k, nuevo);
  if (k === 'avisoProt' || k === 'avisoKcal' || k === 'avisoPeso') programarAvisoProt();
  if (k === 'avisoDormir' || k === 'avisoSemReloj') { if (nuevo && NATIVO) await nativo('LocalNotifications', 'requestPermissions'); programarAvisosReloj(); }
  if (k === 'sencillo' || k === 'animaciones') { aplicarSencillo(); pintarTab(); }
  if (k === 'salud' && nuevo) leerSalud(true);
  if (k === 'salud' && !nuevo) { LS.del('gym_salud'); LS.del('gym_salud_firma'); LS.del('gym_salud_aviso'); actualizarWidgets(); }
  if (k === 'salud' || k === 'avisoPasos') configurarPasos();
  if (k === 'pantalla') { if (nuevo && sesionActiva()) pedirPantalla(); if (!nuevo) soltarPantalla(); }
  abrirAjustes();
}
// Hora de un aviso: se vuelve a programar al momento. Vacía (la borraste) = la de siempre
function cambiarHora(k, v) {
  if (!HORAS_AVISO[k]) return;
  if (v) setAjuste('hora_' + k, v); else { LS.del('gym_cfg_hora_' + k); abrirAjustes(); }
  if (k === 'avisoDormir' || k === 'avisoSemReloj') programarAvisosReloj(); else programarAvisoProt();
}
function cambiarMetaPasos(d) {
  setAjuste('metaPasos', Math.max(3000, Math.min(20000, META_PASOS() + d)));
  configurarPasos(); abrirAjustes();
}
/* ----- Diagnóstico (APK): el peso que ve la app en Health Connect y los widgets ----- */
const APPS_SALUD = { 'com.femmto.app': 'Femmto', 'com.google.android.apps.fitness': 'Google Fit', 'com.fitbit.FitbitMobile': 'Fitbit',
  'com.google.android.apps.healthdata': 'Health Connect', 'com.garmin.android.apps.connectmobile': 'Garmin Connect',
  'com.mi.health': 'Mi Fitness', 'com.xiaomi.wearable': 'Mi Fitness', 'com.huawei.health': 'Huawei Salud', 'com.google.android.gms': 'Google', 'android': 'el celular' };
const nombreApp = p => APPS_SALUD[p] || String(p).split('.').pop();
const cuandoTexto = d => diaCorto(claveDia(d)) + ', ' + horaTexto(d);
const haceCuanto = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'hace un momento' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : 'hace ' + Math.round(m / 1440) + ' días'; };
/** @type {any} */
let DIAG = null;
const encabezadoDiag = () => html`<div class="row between ajhead"><div class="t2">Diagnóstico</div><button class="cerrar" ${on('abrirAjustes')} aria-label="Volver">✕</button></div>`;
async function abrirDiagnostico() {
  $('sheet').innerHTML = html`${encabezadoDiag()}<div class="muted" style="margin:14px 0">Revisando el APK, Health Connect y los widgets…</div>`;
  if (!$('modal').classList.contains('show')) abrirModal('completa');
  const [e, info] = await Promise.all([nativo('GymNativo', 'estado'), nativo('App', 'getInfo')]);
  DIAG = { e: e || null, apk: (e && e.apk) || (info && info.version) || '' };
  if (!DIAG.e) DIAG.hc = await hc('isAvailable');
  pintarDiagnostico();
}
function lineasDiagnostico() {
  const L = [], d = DIAG || {}, e = d.e, s = LS.get('gym_salud', null);
  L.push(['h', 'App']);
  L.push([true, 'App ' + VERSION_APP + ' · APK ' + (d.apk || 'sin versión')]);
  if (!e || !e.soloPeso) L.push([false, 'Tu APK es anterior: descarga Gym.apk de nuevo (Releases) e instálalo encima. Sin él no se lee el peso de tu báscula.']);
  L.push(['h', 'Health Connect']);
  if (e) {
    L.push([e.sdk === 'disponible', e.sdk === 'disponible' ? 'Disponible en este celular' : e.sdk === 'actualizar' ? 'Hay que actualizar Health Connect (Play Store)' : 'No está en este celular']);
    if (e.errorHC || e.error) L.push([false, 'Health Connect respondió con error: ' + (e.errorHC || e.error) + '. Vuelve a intentar en un momento.']);
    if (e.notificaciones === false) L.push([false, 'Notificaciones apagadas para Gym: los avisos de peso y proteína no pueden salir. Actívalas en Ajustes del celular → Apps → Gym → Notificaciones.']);
    if (e.permisos && e.soloPeso) L.push([e.permisos.includes('READ_WEIGHT'), e.permisos.includes('READ_WEIGHT') ? 'Peso: con permiso' : 'Peso: sin permiso (toca "Dar permiso")']);
  } else if (d.hc) L.push([!!d.hc.available, d.hc.available ? 'Disponible en este celular' : 'No disponible']);
  L.push([ajuste('salud', false) ? true : false, ajuste('salud', false) ? 'Conectado en Ajustes' : 'Apagado en Ajustes: actívalo para leer tus datos']);
  if (s && s.dias) {
    L.push(['h', 'Peso de la báscula · ' + haceCuanto(s.ts)]);
    const u = s.dias[s.dias.length - 1];
    L.push([s.dias.length > 0, s.dias.length ? s.dias.length + (s.dias.length === 1 ? ' día' : ' días') + ' con peso de ' + nombreApp(s.app) + ' · último: ' + u.kg + ' kg el ' + ddmm(u.k) + ' a las ' + u.hora
      : 'Ningún peso de ' + s.app + ' en 30 días: revisa que tu báscula comparta el peso con Health Connect, o que el paquete sea ese']);
    const otras = (s.fuentes || []).filter(x => x !== s.app);
    if (otras.length) L.push([null, 'Peso que se ignora (de otras apps): ' + otras.map(x => nombreApp(x) + ' (' + x + ')').join(', ')]);
    (s.errores || []).forEach(x => L.push([false, 'Error al leer ' + x]));
  }
  L.push(['h', 'Pasos y sueño']);
  L.push([garminListo() ? true : null, garminListo() ? 'Salen de tu reloj Garmin (hoja "Garmin 2026"), ya no de Health Connect' : 'Conecta tu reloj en Ajustes › Reloj Garmin para ver pasos y sueño']);
  if (e) {
    const W = { proteina: 'Proteína', hoy: 'Hoy toca', carrera: 'Carrera', semana: 'Tu semana', reloj: 'Tu reloj' }, w = e.widgets || {}, total = Object.keys(W).reduce((a, k) => a + (w[k] || 0), 0);
    L.push(['h', 'Widgets']);
    L.push([total > 0 ? true : null, total ? 'En tu pantalla: ' + Object.keys(W).filter(k => w[k]).map(k => W[k] + (w[k] > 1 ? ' ×' + w[k] : '')).join(', ')
      : 'No hay widgets puestos: mantén presionado un espacio vacío de la pantalla de inicio → Widgets → Gym']);
    L.push([e.widgetsTs > 0 && Date.now() - e.widgetsTs < 864e5, e.widgetsTs ? 'Datos que les mandó la app: ' + haceCuanto(e.widgetsTs) : 'La app todavía no les ha mandado datos']);
    if (e.cola) L.push([null, e.cola + ' comida' + (e.cola === 1 ? '' : 's') + ' del widget esperando a sumarse']);
  }
  return L;
}
function textoDiagnostico() {
  return ['Diagnóstico Gym · ' + new Date().toLocaleString('es-MX')].concat(lineasDiagnostico().map(l => l[0] === 'h' ? '\n' + String(l[1]).toUpperCase() : (l[0] === true ? '✓ ' : l[0] === false ? '✗ ' : '• ') + l[1])).join('\n');
}
function pintarDiagnostico() {
  const ic = { true: ['✓', 'ok'], false: ['✗', 'red'], null: ['•', 'muted'] };
  $('sheet').innerHTML = html`${encabezadoDiag()}<div class="diag">${lineasDiagnostico().map(l => l[0] === 'h' ? html`<div class="t1 dh">${l[1]}</div>`
      : html`<div class="dl"><b style="color:var(--${ic[l[0]][1]})">${ic[l[0]][0]}</b><span>${l[1]}</span></div>`)}</div>` +
    html`<div class="diag-bt"><button class="btn sm" ${on('leerSaludDiag')}>Leer ahora</button>` +
    html`<button class="btn ghost sm" ${on('permisosDiagnostico')}>Dar permiso</button>` +
    html`<button class="btn ghost sm" ${on('abrirHealthConnect')}>Abrir Health Connect</button>` +
    html`<button class="btn ghost sm" ${on('widgetsYa')}>Actualizar widgets</button>` +
    html`<button class="btn ghost sm" ${on('copiarDiagnostico')}>Copiar</button></div>` +
    usarOtraBascula() +
    html`<div class="protocolo"><b>¿No llega tu peso?</b> Health Connect solo guarda lo que otra app le manda. Abre la app de tu báscula (Femmto) y activa compartir el peso ` +
    html`con Health Connect. En el celular: Ajustes → Health Connect → Permisos de apps.</div>`;
}
// Si tu báscula manda el peso con otro nombre de paquete: elegir de cuál app tomarlo (solo las que sí mandaron peso)
function usarOtraBascula() {
  const s = LS.get('gym_salud', null), otras = ((s && s.fuentes) || []).filter(x => x !== appBascula() && !/garmin/i.test(x));
  if (!otras.length) return '';
  return crudo(html`<div class="muted" style="margin-top:10px">¿Tu báscula es otra de estas? Tómalo de:</div><div class="diag-bt">` +
    otras.map(x => html`<button class="btn ghost sm" ${on('elegirBascula', x)}>${nombreApp(x)} (${x})</button>`).join('') + html`</div>`);
}
function elegirBascula(app) {
  setAjuste('appBascula', app); LS.del('gym_salud_firma'); LS.del('gym_salud_aviso');
  toast('Peso de ' + nombreApp(app)); leerSalud(true).then(abrirDiagnostico);
}
async function permisosDiagnostico() {
  if (await conectarSalud()) { if (!ajuste('salud', false)) setAjuste('salud', true); configurarPasos(); await leerSalud(true); }
  abrirDiagnostico();
}
function widgetsYa() {
  if (!DATA) return;
  clearTimeout(WIDGET_T);
  nativo('GymNativo', 'guardarWidgets', { datos: datosWidgets() }).then(() => { toast('Widgets actualizados ✓'); abrirDiagnostico(); });
}
function cambiarMeta(d) {
  DATA.metaProteina = Math.max(40, Math.min(300, metaProt() + d));
  LS.set('gym_data', DATA);
  encolar('saveConfig', [{ metaProteina: DATA.metaProteina }], 'cfg-meta');
  abrirAjustes();
}
function cambiarDias(d) {
  const nuevos = bvToggle(DATA.dias || [], d);
  if (!nuevos.length) return toast('Deja al menos un día');
  DATA.dias = nuevos; LS.set('gym_data', DATA);
  encolar('saveConfig', [{ dias: nuevos }], 'cfg-dias');
  abrirAjustes();
}
function cambiarMetaCintura(d) {
  if (!DATA.cuerpo) return;
  const base = DATA.cuerpo.meta || (DATA.cuerpo.actual ? Math.round((DATA.cuerpo.actual - 4) * 2) / 2 : 80);
  DATA.cuerpo.meta = Math.max(50, Math.min(150, base + d));
  LS.set('gym_data', DATA);
  encolar('saveConfig', [{ metaCintura: DATA.cuerpo.meta }], 'cfg-cintura');
  abrirAjustes();
}
function guardarCarrera(km) {
  const f = ($('carFecha') || {}).value;
  if (km && !f) return toast('Elige primero la fecha de la carrera');
  if (km && f < hoy()) return toast('Esa fecha ya pasó: elige la de tu siguiente carrera');
  DATA.carrera = km ? { fecha: f, km: km, nombre: km === 21 ? 'medio maratón' : km + 'K' } : null;
  if (!km) DATA.plan = null;
  if (km) setAjuste('troteMant', false);
  LS.set('gym_data', DATA);
  encolar('saveConfig', [{ carrera: DATA.carrera }], 'cfg-carrera');
  toast(km ? 'Carrera guardada ✓' : 'Sin carrera');
  abrirAjustes();
  setTimeout(() => enviar().then(actualizar), 1500);
}
function descargarRespaldo() {
  const datos = { exportado: new Date().toISOString(), pendientes: cola().map(op => op.action === 'saveFoto' ? Object.assign({}, op, { args: ['(foto)'] }) : op), datos: DATA, sesion: sesion(), local: LS.get('gym_local', null) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = 'gym-respaldo-' + hoy() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
// Lo que tu coach aprendió de ti (lo anota al terminar cada sesión): se puede borrar una por una
function abrirMemoria() {
  const mem = DATA.memoria || [];
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Lo que tu coach aprendió de ti</div><button class="btn ghost sm" ${on('abrirAjustes')}>←</button></div>` +
    html`<div class="muted" style="margin:4px 0 10px">Lo anota en el resumen al terminar cada sesión y lo usa en el foco del día. Toca ✕ para que lo olvide.</div>` +
    (mem.length ? html`<ul class="memlista">${mem.map((m, i) => html`<li><span>${m}</span><button ${on('borrarMemoria', i)} aria-label="Olvidar esto">✕</button></li>`)}</ul>`
      : html`<div class="muted">Todavía nada.</div>`);
  abrirModal();
}
async function borrarMemoria(i) {
  if (!navigator.onLine) return toast('Necesitas señal');
  const antes = DATA.memoria.slice(); DATA.memoria.splice(i, 1); abrirMemoria();
  try { DATA.memoria = await apiPost('memoria', [{ borrar: i }]); LS.set('gym_data', DATA); toast('Listo, lo olvidó'); }
  catch (e) { DATA.memoria = antes; toast('No se pudo: ' + e.message.slice(0, 60)); }
  if ($('modal').classList.contains('show') && $('sheet').querySelector('.memlista')) abrirMemoria();
}
