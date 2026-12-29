// Respaldo (v13.8): guardar una copia de lo que vive en este celular, restaurarla y el recordatorio de hacerla.
// Sin hoja, todo lo tuyo está solo aquí: la copia lo trae completo. Con hoja, tus entrenamientos ya están en Google; la copia
// trae lo que no sube (ajustes, orden de tus ejercicios, fotos de tus máquinas). Ninguna clave ni conexión sale en la copia.
// (Parte de la app: se carga después de ajustes.js; ver el orden en index.html)

const SIN_COPIA = new Set(['gym_api', 'gym_key', 'gym_ia_key', 'gym_ia_claude', 'gym_garmin_api', 'gym_garmin_key', 'gym_disp',   // claves y conexión
  'gym_queue', 'gym_data', 'gym_fotos', 'gym_garmin_data', 'gym_garmin_hora', 'gym_garmin_trotes', 'gym_metas_env', 'gym_nut_sync77', 'gym_widget_ids',   // se vuelve a bajar o a calcular
  'gym_salud', 'gym_salud_firma', 'gym_salud_aviso', 'gym_salud_reloj', 'gym_fondo_no', 'gym_errores', 'gym_jserr', 'gym_rest', 'gym_foto_espera',   // de este celular
  'gym_fotomaq', 'gym_chat', 'gym_chat_ant', 'gym_respaldo']);
const claveDeLaApp = k => Object.keys(ALMACEN).some(a => a.endsWith('_') ? k.startsWith(a) && k.length > a.length : k === a);
const enCopia = k => /^gym_/.test(k) && claveDeLaApp(k) && !SIN_COPIA.has(k) && !k.startsWith('gym_par_');   // gym_par_: lo de tu compañero no es tuyo
// Con hoja solo vuelve lo que no está en ella ni lleva fecha: lo de cada día lo manda la hoja, que es la más nueva
const deHoja = k => enCopia(k) && !/_\d{4}-\d{2}-\d{2}/.test(k) && !['gym_local', 'gym_nut', 'gym_inicio'].includes(k);
const COPIA_ANTES = '@antes-de-restaurar';   // en IndexedDB: cómo estaba todo antes de restaurar (para deshacer)
const estadoCopia = () => LS.get('gym_respaldo', null) || {};
const ponerCopia = o => LS.set('gym_respaldo', Object.assign(estadoCopia(), o));

function armarCopia() {
  const claves = {};
  LS.claves().filter(enCopia).forEach(k => { claves[k] = LS.get(k, null); });
  return { app: 'gym', formato: 2, version: VERSION_APP, exportado: new Date().toISOString(), modo: enLocal() ? 'local' : 'hoja', nombre: DATA && DATA.nombre || '', claves: claves, fotos: Object.assign({}, FOTOS_MAQ) };
}
// Lo que trae una copia (o este celular), en números
function cuentaDe(l) {
  const dias = [...new Set(l.series.map(x => x.day))], pesos = Object.keys(l.pesos || {}), tr = l.trotes || [];
  return { dias: dias.length, pesos: pesos.length, trotes: tr.length, ult: dias.concat(pesos, tr.map(t => claveDia(new Date(t.ts)))).sort().pop() || '' };
}
const textoCuenta = c => [plural(c.dias, 'entrenamiento', 'entrenamientos'), c.trotes ? plural(c.trotes, 'trote', 'trotes') : '', plural(c.pesos, 'peso', 'pesos')].filter(Boolean).join(', ') + (c.ult ? '. Lo último, del ' + fechaCopia(c.ult) : '');
const fechaCopia = k => { const [a, m, d] = k.split('-').map(Number); return d + ' de ' + MESES_BN[m - 1] + (a === new Date().getFullYear() ? '' : ' de ' + a); };
const hace = ms => { const n = difDias(claveDia(new Date(ms)), hoy()); return n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : 'Hace ' + n + ' días'; };

/* ----- La pantalla (Ajustes › Respaldo) ----- */
let COPIA_AVISO = '';
function abrirRespaldo() {
  const loc = enLocal(), e = estadoCopia(), cada = cadaCopia();
  $('sheet').innerHTML = html`<div class="aj2"><div class="row between ajhead"><div class="t2">Respaldo</div><button class="cerrar" ${on('abrirAjustes')} aria-label="Volver a Ajustes">${ICO_ATRAS}</button></div>` +
    html`<p class="conf-nota">${loc ? 'Todo lo tuyo está solo en este celular. Si lo pierdes o borras la app, se recupera con una copia.'
      : 'Tus entrenamientos, tu peso y tu comida ya están en tu hoja de Google. Aquí se copia lo que solo vive en este celular: tus ajustes, el orden de tus ejercicios y las fotos de tus máquinas.'}</p>` +
    (COPIA_AVISO === 'apk' ? html`<p class="nv-error" role="alert">Tu app instalada es anterior y no puede guardar archivos. <a href="https://github.com/MartinRTX/Gym/releases/download/apk/Gym.apk" target="_blank" rel="noopener">Descarga la nueva</a> e instálala encima: no se borra nada.</p>` : '') +
    html`<button class="btn block" id="copiaOk" ${on('descargarRespaldo')}>Guardar una copia</button><p class="nv-nota">${e.ult ? 'La última: ' + hace(e.ult).toLowerCase() + '. ' : ''}Es un archivo: guárdalo en Drive o mándatelo por correo. No lleva tus claves.</p>` +
    ajGrupo('Recuperar', [
      ajIr('Restaurar una copia', 'Antes de cambiar algo te digo qué trae', '', on('elegirCopia')),
      e.antes ? ajIr('Deshacer la restauración', 'Todo como estaba antes de restaurar', hace(e.antes), on('pedirDeshacerCopia')) : ''
    ]) +
    ajGrupo(loc ? 'Recordarme' : 'Tu hoja', loc ? [
      ajSeg('Cada cuándo', '', [['no', 'Nunca'], ['semana', 'Cada semana'], ['mes', 'Cada mes']], cada, 'elegirCadaCopia'),
      NATIVO && cada !== 'no' ? ajInfo('Hora del aviso', '', campoHora('avisoRespaldo', 'Hacer una copia')) : ''
    ] : [
      DATA.respaldo === undefined ? '' : ajInfo('Copia de tu hoja', 'Se hace sola cada semana, en la carpeta «Respaldos Gym»' + (DATA.dueno ? ' de tu Drive' : ''), html`<em class="aj-val">${DATA.respaldo ? hace(new Date(DATA.respaldo + 'T12:00:00').getTime()) : 'Esta noche'}</em>`)
    ]) + html`<input type="file" id="copiaArchivo" class="hide" aria-label="Archivo de respaldo" ${ev('change', 'leerCopia', EL)}></div>`;
  COPIA_AVISO = '';
  abrirModal('completa');
}

/* ----- Guardar ----- */
async function descargarRespaldo() {
  if (enLocal()) await enviar();   // lo que acabas de anotar, ya en su lugar
  const nombre = 'gym-respaldo-' + hoy() + '.json', texto = JSON.stringify(armarCopia());
  if (NATIVO) {
    // En dos pasos: el texto (puede pesar varios MB por las fotos) va antes, y luego Android pregunta dónde guardarlo
    const listo = await nativo('GymNativo', 'prepararArchivo', { texto: texto });
    if (!listo) { COPIA_AVISO = 'apk'; return abrirRespaldo(); }
    const r = await nativo('GymNativo', 'guardarArchivo', { nombre: nombre, tipo: 'application/json' });
    if (!r) return toast('No se pudo guardar la copia: elige otra carpeta');
    if (!r.ok) return;   // cerraste la ventana de Android sin elegir
  } else {
    const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  ponerCopia({ ult: Date.now() }); programarAvisoProt(); pintarTab(); hap('ok');
  if ($('copiaOk')) abrirRespaldo();
  toast(NATIVO ? 'Copia guardada' : 'Copia descargada');
}

/* ----- Restaurar ----- */
/** @type {any} */
let COPIA = null;   // la copia elegida, ya revisada, mientras confirmas
function elegirCopia() { const i = $('copiaArchivo'); if (i) { i.value = ''; i.click(); } }
const diaBueno = k => /^\d{4}-\d{2}-\d{2}$/.test(k);
const localBueno = l => !!l && typeof l === 'object' && !!l.perfil && Array.isArray(l.perfil.dias) && Array.isArray(l.series) && l.series.every(x => x && x.uid && typeof x.name === 'string' && diaBueno(x.day) && Array.isArray(x.sets)) &&
  (!l.trotes || Array.isArray(l.trotes));
// El texto del archivo → { modo, claves, fotos, cuando } o un mensaje de por qué no sirve
function revisarCopia(texto) {
  let d; try { d = JSON.parse(texto); } catch (e) { return 'Ese archivo no es una copia de Gym.'; }
  if (!d || typeof d !== 'object' || !d.exportado) return 'Ese archivo no es una copia de Gym.';
  const vieja = d.formato === undefined, claves = {}, fotos = {};
  if (vieja && !d.local) return 'Esa copia es de antes y no trae nada que restaurar: lo tuyo está en tu hoja de Google.';
  if (Number(d.formato) > 2) return 'Esa copia es de una versión más nueva: actualiza la app y vuelve a intentar.';
  const dentro = vieja ? { gym_local: d.local } : d.claves || {};
  Object.keys(dentro).filter(enCopia).forEach(k => { if (dentro[k] !== null) claves[k] = dentro[k]; });
  Object.keys(d.fotos || {}).forEach(n => { if (n[0] !== '@' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.fotos[n])) fotos[n] = d.fotos[n]; });
  const modo = vieja || d.modo === 'local' ? 'local' : 'hoja';
  if (modo === 'local' && !localBueno(claves.gym_local)) return 'Esa copia está dañada o incompleta. No cambié nada.';
  return { modo: modo, vieja: vieja, claves: claves, fotos: fotos, cuando: String(d.exportado), version: d.version || '' };
}
function leerCopia(el) {
  const f = el.files && el.files[0]; if (!f) return;
  if (f.size > 80e6) return copiaMala('Ese archivo es demasiado grande para ser una copia de Gym.');
  f.text().then(t => { const c = revisarCopia(t); if (typeof c === 'string') copiaMala(c); else verCopia(c); }, () => copiaMala('No pude leer ese archivo.'));
}
const nuevoCel = () => !API || !KEY;   // primera vez: aún no hay nada que perder
const cabCopia = t => html`<div class="row between ajhead"><div class="t2">${t}</div><button class="cerrar" ${nuevoCel() ? on('cerrarModal') : on('abrirRespaldo')} aria-label="Volver">${ICO_ATRAS}</button></div>`;
function copiaMala(msg) {
  COPIA = null;
  $('sheet').innerHTML = html`<div class="aj2">${crudo(cabCopia('No se puede restaurar'))}<p class="conf-nota" role="alert">${msg}</p><button class="btn block" ${nuevoCel() ? on('cerrarModal') : on('abrirRespaldo')}>Entendido</button></div>`;
  abrirModal('completa');
}
function verCopia(c) {
  if (c.modo === 'local' && !nuevoCel() && !enLocal()) return copiaMala('Esa copia es de la app sin hoja y aquí usas tu hoja de Google: mezclarlas revolvería tus datos. Restáurala en un celular que use la app sin hoja.');
  if (c.modo === 'hoja' && (nuevoCel() || enLocal())) return copiaMala('Esa copia es de alguien que usa su hoja de Google. Conecta primero esa hoja (ahí están los entrenamientos) y después restaura la copia.');
  COPIA = c;
  const loc = c.modo === 'local', fecha = new Date(c.cuando), nf = Object.keys(c.fotos).length, de = loc ? cuentaDe(c.claves.gym_local) : null, mio = loc && !nuevoCel() ? cuentaDe(leerLocal()) : null;
  // Lo que tienes aquí y la copia no trae
  const enElla = mio ? new Set(c.claves.gym_local.series.map(x => x.uid)) : null, pierde = mio ? new Set(leerLocal().series.filter(x => !enElla.has(x.uid)).map(x => x.day)).size : 0;
  $('sheet').innerHTML = html`<div class="aj2">${crudo(cabCopia('Restaurar esta copia'))}<div class="conf-lista copia">` +
    html`<div><small>La copia${isNaN(fecha.getTime()) ? '' : ', del ' + fechaCopia(claveDia(fecha))}</small><b>${loc ? textoCuenta(de) : 'Tus ajustes y el orden de tus ejercicios'}</b>${nf ? html`<span>${plural(nf, 'foto de máquina', 'fotos de máquinas')}</span>` : ''}</div>` +
    html`${mio ? html`<div><small>En este celular</small><b>${textoCuenta(mio)}</b></div>` : ''}</div>` +
    html`${pierde ? html`<p class="nv-error">Aquí tienes ${plural(pierde, 'entrenamiento', 'entrenamientos')} que la copia no trae: si restauras, se ${pierde === 1 ? 'quita' : 'quitan'}.</p>` : ''}` +
    html`<p class="conf-nota">${!loc ? 'Se cambian tus ajustes de este celular. Tu hoja de Google no se toca.' : mio ? 'Se cambia todo lo de este celular por lo de la copia. Antes guardo cómo está ahora, por si quieres deshacerlo.' : 'Vuelve todo: entrenamientos, peso, comida, plan y ajustes. Las claves de la IA se ponen otra vez.'}</p>` +
    html`<button class="btn block" id="copiaSi" ${on('restaurarCopia')}>Restaurar</button><button class="btn ghost block" ${nuevoCel() ? on('cerrarModal') : on('abrirRespaldo')}>Mejor no</button></div>`;
  abrirModal('completa');
}
// Pone las claves de una copia; si algo sale mal deja todo como estaba y regresa false
function ponerClaves(claves, vale, limpia) {
  const antes = {}; LS.claves().filter(vale).forEach(k => { antes[k] = LS.get(k, null); });
  const poner = (o, borra) => { if (borra) LS.claves().filter(vale).forEach(k => LS.del(k)); return Object.keys(o).filter(vale).every(k => LS.set(k, o[k])); };
  try { if (poner(claves, limpia) && (!claves.gym_local || datosLocales())) return true; } catch (e) { registrarError('Restaurar: ' + (e && e.message || e), 'ponerClaves'); }
  poner(antes, true);
  return false;
}
async function restaurarCopia() {
  const c = COPIA, b = $('copiaSi'); if (!c || !b || b.disabled) return;
  b.disabled = true; b.textContent = 'Restaurando…';
  const loc = c.modo === 'local', nuevo = nuevoCel();
  if (!nuevo) {
    if (loc) await enviar();
    try { await IDB.poner(COPIA_ANTES, armarCopia()); } catch (e) { return copiaMala('No hay espacio para guardar antes cómo está tu celular. No cambié nada.'); }
  }
  if (!ponerClaves(c.claves, loc ? enCopia : deHoja, loc && !c.vieja)) return copiaMala('No se pudo restaurar: la copia está dañada o no hay espacio. Tu celular quedó como estaba.');
  await Promise.all(Object.keys(c.fotos).map(n => IDB.poner(n, c.fotos[n]))).catch(() => {});
  ponerCopia(nuevo ? { hecho: Date.now() } : { antes: Date.now(), hecho: Date.now() });
  terminarCopia(loc);
}
// Todo lo de la copia ya está puesto: se vuelve a abrir la app desde cero
function terminarCopia(loc) {
  if (loc) {
    API = 'local'; KEY = 'local'; LS.set('gym_api', API); LS.set('gym_key', KEY); LS.set('gym_bienvenida', true); LS.set('gym_tour', true);
    guardarCola(cola().filter(op => op.k !== 'local')); LS.del('gym_data');
    DATA = datosLocales(); LS.set('gym_data', DATA);
  }
  location.reload();
}
function pedirDeshacerCopia() {
  $('sheet').innerHTML = html`<div class="aj2">${crudo(cabCopia('Deshacer la restauración'))}<p class="conf-nota">Este celular regresa a como estaba antes de restaurar. Lo que hayas anotado después de restaurar se quita.</p>` +
    html`<button class="btn block" id="copiaSi" ${on('deshacerCopia')}>Deshacer</button><button class="btn ghost block" ${on('abrirRespaldo')}>Mejor no</button></div>`;
  abrirModal('completa');
}
async function deshacerCopia() {
  let a = null; try { a = (await IDB.todas())[COPIA_ANTES]; } catch (e) { /* abajo */ }
  if (!a || (a.modo === 'local') !== enLocal()) return copiaMala('Ya no está guardado cómo estaba antes.');
  if (enLocal()) await enviar();
  if (!ponerClaves(a.claves, a.modo === 'local' ? enCopia : deHoja, a.modo === 'local')) return copiaMala('No se pudo deshacer: no hay espacio. Tu celular quedó como estaba.');
  const fotos = a.fotos || {};
  await Promise.all(Object.keys(FOTOS_MAQ).filter(n => !fotos[n]).map(n => IDB.quitar(n)).concat(Object.keys(fotos).map(n => IDB.poner(n, fotos[n])), [IDB.quitar(COPIA_ANTES)])).catch(() => {});
  ponerCopia({ antes: 0, hecho: 0 });
  terminarCopia(a.modo === 'local');
}
// Al abrir después de restaurar: se dice, con Deshacer a la mano
function avisarRestaurada() {
  const e = estadoCopia(); if (!e.hecho) return;
  ponerCopia({ hecho: 0 });
  toast('Copia restaurada', '', e.antes ? { txt: 'Deshacer', fn: pedirDeshacerCopia } : undefined);
}
// Celular nuevo: desde la primera pregunta
function bnRestaurar() {
  $('sheet').innerHTML = html`<div class="aj2">${crudo(cabCopia('Restaurar una copia'))}<p class="conf-nota">Elige el archivo que guardaste: se llama «gym-respaldo» y la fecha. Vuelve todo como estaba y no tienes que contestar las preguntas.</p>` +
    html`<button class="btn block" ${on('elegirCopia')}>Elegir el archivo</button><input type="file" id="copiaArchivo" class="hide" aria-label="Archivo de respaldo" ${ev('change', 'leerCopia', EL)}></div>`;
  abrirModal('completa');
}

/* ----- Recordatorio (solo sin hoja: con hoja la copia se hace sola) ----- */
const cadaCopia = () => { const c = ajuste('respaldoCada', 'mes'); return ['no', 'semana', 'mes'].includes(c) ? c : 'mes'; };
function elegirCadaCopia(c) { setAjuste('respaldoCada', c); hap('tecla'); programarAvisoProt(); pintarTab(); abrirRespaldo(); }
// El día en que toca la siguiente (AAAA-MM-DD) o '' si no hay que recordar. La primera, cuando ya hay algo que cuidar
function tocaCopia() {
  if (!enLocal() || cadaCopia() === 'no') return '';
  const l = leerLocal(), dias = [...new Set(l.series.map(x => x.day))].sort(), ult = estadoCopia().ult;
  if (dias.length < 3) return '';
  return sumarDias(ult ? claveDia(new Date(ult)) : dias[2], ult ? cadaCopia() === 'semana' ? 7 : 30 : 0);
}
const AVISO_COPIA = 97;
function avisoCopia(ahora) {
  const k = tocaCopia(); if (!k) return null;
  let f = aLaHora(new Date((k > hoy() ? k : hoy()) + 'T12:00:00'), 'avisoRespaldo');
  if (f <= ahora) { f = new Date(f); f.setDate(f.getDate() + 1); }
  return { id: AVISO_COPIA, channelId: 'respaldo', schedule: { at: f, allowWhileIdle: true }, title: 'Guarda una copia de tus datos', body: 'Todo lo tuyo está solo en este celular. Toca aquí: es un minuto.', extra: { accion: 'respaldo' } };
}
