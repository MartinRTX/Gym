// Reloj Garmin: lo que manda tu hoja "Garmin 2026" (script/Garmin.gs, con la Personal API oficial de Garmin; solo lectura).
// Aparece como la pestaña "Reloj" de la barra de abajo (a la derecha) cuando lo conectas en Ajustes › Reloj Garmin.
// Si no lo conectas, nada cambia. Trote también lee de aquí tus carreras (trote.js).
// (Parte de la app: se carga después de ruta.js; ver el orden en index.html)

/* ===================== Conexión ===================== */
const garminListo = () => !!(LS.get('gym_garmin_api', '') && LS.get('gym_garmin_key', ''));
let GARMIN = LS.get('gym_garmin_data', null), GARMIN_CARGANDO = false, GARMIN_ERROR = '';
async function garminPedir(action, url, clave) {
  const corte = typeof AbortController === 'function' ? new AbortController() : null;
  const reloj = corte ? setTimeout(() => corte.abort(), action === 'sincronizar' ? 120000 : 45000) : null;
  try {
    // text/plain: sin verificación previa de CORS (Apps Script no la contesta); la clave va en el cuerpo, no en el link
    const r = await fetch(url || LS.get('gym_garmin_api', ''), { method: 'POST', redirect: 'follow', signal: corte ? corte.signal : undefined,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: clave || LS.get('gym_garmin_key', ''), action: action }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Tu hoja de Garmin no contestó bien');
    return j.result;
  } catch (e) { throw e && e.name === 'AbortError' ? new Error('Tu hoja de Garmin tardó demasiado') : e; }
  finally { clearTimeout(reloj); }
}
// Trae lo último (si lo de este celular tiene más de 30 min o lo pides tú) y repinta
async function garminActualizar(forzar, sincronizar) {
  if (!garminListo() || GARMIN_CARGANDO) return;
  const hace = Date.now() - LS.get('gym_garmin_hora', 0);
  if (!forzar && GARMIN && hace < 30 * 60000) return;
  GARMIN_CARGANDO = true; GARMIN_ERROR = '';
  if (TAB === 'Reloj') pintarReloj();
  try {
    GARMIN = await garminPedir(sincronizar ? 'sincronizar' : 'resumen');
    LS.set('gym_garmin_data', GARMIN); LS.set('gym_garmin_hora', Date.now());
    if (sincronizar) toast('Datos del reloj al día ✓');
    if (importarTrotesReloj() && TAB === 'Entrenar' && GRUPO === 'Trote') pintarEntrenar();
  } catch (e) {
    GARMIN_ERROR = navigator.onLine === false ? 'Sin señal: ves lo último que llegó' : String(e && e.message || e);
  } finally {
    GARMIN_CARGANDO = false;
    if (TAB === 'Reloj') pintarReloj();
  }
}
function garminSincronizar() { hap('tecla'); return garminActualizar(true, true); }

/* ----- Ajustes › Reloj Garmin ----- */
function abrirGarmin() {
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Reloj Garmin</div><button class="btn ghost sm" ${on('abrirAjustes')}>←</button></div>` +
    html`<div class="muted" style="margin:4px 0 12px">Pega el link /exec de tu hoja "Garmin 2026" (Extensiones › Apps Script › Implementar) y la clave que pusiste en Garmin › Configurar. ` +
    html`Solo lee tus datos: la app no puede cambiar nada en tu cuenta de Garmin.</div>` +
    html`<input class="campo" id="gaUrl" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${LS.get('gym_garmin_api', '')}">` +
    html`<input class="campo" id="gaClave" type="password" autocomplete="off" placeholder="Clave" value="${LS.get('gym_garmin_key', '')}">` +
    html`<div class="acts">${garminListo() ? html`<button class="btn ghost" ${on('quitarGarmin')}>Desconectar</button>` : ''}<button class="btn" ${on('guardarGarmin')}>Conectar</button></div>`;
  abrirModal();
}
async function guardarGarmin() {
  const url = String($('gaUrl').value || '').trim(), clave = String($('gaClave').value || '').trim();
  if (!/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(url)) return toast('El link debe ser el /exec de tu Apps Script', 'error');
  if (clave.length < 8) return toast('La clave tiene al menos 8 caracteres', 'error');
  toast('Probando…');
  try {
    const r = await garminPedir('resumen', url, clave);
    LS.set('gym_garmin_api', url); LS.set('gym_garmin_key', clave);
    GARMIN = r; LS.set('gym_garmin_data', r); LS.set('gym_garmin_hora', Date.now());
    hap('ok'); toast('Reloj conectado ✓ ' + (r.dias || []).length + ' días');
    cerrarModal(); asegurarTabReloj(); verTab('Reloj');
  } catch (e) { toast('No se pudo: ' + String(e && e.message || e), 'error'); }
}
function quitarGarmin() {
  ['gym_garmin_api', 'gym_garmin_key', 'gym_garmin_data', 'gym_garmin_hora'].forEach(k => LS.del(k));
  GARMIN = null;
  asegurarTabReloj();
  toast('Reloj desconectado'); abrirAjustes();
}

/* ===================== Trotes: tus carreras del reloj llegan solas (v11.0) =====================
   Martin no anota sus trotes: los registra el reloj. Cada carrera de los últimos 14 días que aún no esté en tu hoja se
   manda como trote (uid "ga-<id de Garmin>", con pulso y nombre). El script no la repite: busca el uid, y si ya llegó de
   Health Connect completa ESA fila con el pulso. Lo que anotaste a mano ese día con los mismos km no se toca. */
const ES_CARRERA = /running|treadmill|trail|track/i;
function carrerasReloj(dias) {
  return ((GARMIN && GARMIN.actividades) || []).filter(a => ES_CARRERA.test(a.tipo || '') && a.km >= 0.5 && a.min > 0 && a.min / a.km <= 9.5 &&
    a.f && difDias(a.f, hoy()) <= (dias || 14));
}
const mismoKm = (a, b) => Math.abs(a - b) <= Math.max(0.3, Math.max(a, b) * 0.1);
// El trote de ese día con esos km que ya tiene tu hoja (o que va en la cola)
function troteIgual(k, km) {
  const hoja = ((DATA.trotes && DATA.trotes.ultimos) || []).find(t => t.k === k && mismoKm(Number(t.km), km));
  if (hoja) return hoja;
  return trotesPendientes().find(t => claveDia(new Date(t.ts)) === k && mismoKm(Number(t.km), km)) || null;
}
function importarTrotesReloj() {
  if (!garminListo() || !DATA || !DATA.trotes || FECHA) return 0;
  const hechos = LS.get('gym_garmin_trotes', []);
  let n = 0;
  carrerasReloj(14).forEach(a => {
    const uid = 'ga-' + a.id;
    if (hechos.includes(uid)) return;
    hechos.push(uid);
    const ya = troteIgual(a.f, a.km);
    if (ya && (ya.fc || !/^hc-/.test(String(ya.uid || '')))) return;   // ya está completo (o lo anotaste tú)
    encolar('saveTrote', [{ km: a.km, min: Math.round(a.min * 100) / 100, fc: a.fc ? Math.round(a.fc) : '', cad: '', tipo: '', reloj: true,
      notas: ('Reloj Garmin · ' + (a.nom || nombreTipo(a.tipo))).slice(0, 120), ts: new Date(a.f + 'T' + (a.h || '12:00') + ':00').getTime(), uid: uid }]);
    n++;
  });
  LS.set('gym_garmin_trotes', hechos.slice(-200));
  if (n) { toast(n === 1 ? 'Llegó 1 trote de tu reloj' : 'Llegaron ' + n + ' trotes de tu reloj'); actualizarWidgets(); }
  return n;
}

/* ===================== Cuentas con los días ===================== */
// Serie de un dato en los últimos n días: [{ d: 'dd/mm', k, v }]
function garminSerie(campo, n) {
  const dias = (GARMIN && GARMIN.dias) || [];
  return dias.slice(-n).filter(x => typeof x[campo] === 'number').map(x => ({ d: ddmm(x.f), k: x.f, v: x[campo] }));
}
function garminProm(campo, n, sinHoy) {
  const s = garminSerie(campo, n + (sinHoy ? 1 : 0)).filter(x => !sinHoy || x.k < hoy()).slice(-n);
  return s.length ? s.reduce((a, x) => a + x.v, 0) / s.length : null;
}
// El último día que tiene ese dato
function garminUltimo(campo) {
  const s = garminSerie(campo, 3);
  return s.length ? s[s.length - 1] : null;
}
// Cómo va un dato contra tu promedio de 30 días (sin contar ese día). mejorArriba: true si subir es bueno
function garminVsProm(campo, mejorArriba) {
  const u = garminUltimo(campo), p = garminProm(campo, 30, true);
  if (!u || p === null || !p) return null;
  const pct = Math.round((u.v - p) / p * 100);
  return { pct: pct, bien: Math.abs(pct) < 5 ? null : (pct > 0) === mejorArriba, prom: p };
}
const HRV_ESTADO = { BALANCED: 'Equilibrado', UNBALANCED: 'Desequilibrado', LOW: 'Bajo', POOR: 'Bajo', NONE: 'Sin datos', NO_STATUS: 'Calculando' };
const TIPO_ACT = { running: 'Carrera', treadmill_running: 'Caminadora', trail_running: 'Trail', walking: 'Caminata', strength_training: 'Fuerza',
  cycling: 'Bici', indoor_cycling: 'Bici fija', hiking: 'Senderismo', cardio: 'Cardio', hiit: 'HIIT', yoga: 'Yoga', lap_swimming: 'Natación' };
const nombreTipo = t => TIPO_ACT[t] || String(t || 'Actividad').replace(/_/g, ' ');
function horasTxt(h) { if (typeof h !== 'number') return '—'; const m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + pad(m % 60); }

/* ===================== Pestaña Reloj (la de la derecha en la barra de abajo) ===================== */
// Aparece solo con el reloj conectado (Ajustes › Reloj Garmin). Antes ahí estaba el chat con el coach (v11.0: se quitó)
function asegurarTabReloj() {
  if (!garminListo()) {
    if ($('nReloj')) { $('nReloj').remove(); $('vReloj').remove(); if (TAB === 'Reloj') verTab('Entrenar'); }
    return;
  }
  if ($('vReloj')) return;
  const v = document.createElement('div'); v.id = 'vReloj'; v.className = 'hide';
  $('vProgreso').after(v);
  const b = document.createElement('button'); b.id = 'nReloj';
  b.setAttribute('data-click', 'verTab'); b.setAttribute('data-click-a', '["Reloj"]'); ACCIONES_OK.add('verTab');
  b.innerHTML = html`<span class="bola"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6"/><path d="M12 9.5V12l1.6 1.2M9 6.6 9.6 3h4.8l.6 3.6M9 17.4l.6 3.6h4.8l.6-3.6"/></svg></span>Reloj`;
  $('nMusculos').after(b);
}
// Qué es cada dato del reloj: nombre, cómo se escribe y si subir es bueno (para compararlo con tu promedio)
const num0 = v => v === null || v === undefined ? '—' : Math.round(v).toLocaleString('es-MX');
const G_DATO = {
  sueno: { t: 'Sueño', f: horasTxt, arriba: true }, psueno: { t: 'Puntaje de sueño', f: num0, arriba: true },
  hrv: { t: 'HRV de la noche', f: v => num0(v) + ' ms', arriba: true }, fcr: { t: 'FC en reposo', f: v => num0(v) + ' ppm', arriba: false },
  bbmax: { t: 'Body Battery máx.', f: num0, arriba: true }, estres: { t: 'Estrés promedio', f: num0, arriba: false },
  pasos: { t: 'Pasos', f: num0, arriba: true }, mint: { t: 'Minutos intensos', f: num0, arriba: true },
  kcala: { t: 'Kcal activas', f: num0, arriba: true }, resp: { t: 'Respiración', f: v => (Math.round(v * 10) / 10) + ' rpm', arriba: null },
  spo2: { t: 'SpO2', f: v => num0(v) + ' %', arriba: true }, vo2: { t: 'VO2 max', f: v => v.toFixed(1), arriba: true },
  peso: { t: 'Peso (báscula)', f: v => v.toFixed(1) + ' kg', arriba: null }
};
let RELOJ_DIA = null, RELOJ_GRAF = 'sueno';
function garminDia(k) { return ((GARMIN && GARMIN.dias) || []).find(x => x.f === k) || null; }
function garminDiasK() { return ((GARMIN && GARMIN.dias) || []).map(x => x.f).sort(); }
function relojDia(paso) {
  const ks = garminDiasK(), i = ks.indexOf(RELOJ_DIA);
  if (i < 0) return;
  RELOJ_DIA = ks[Math.max(0, Math.min(ks.length - 1, i + paso))]; hap('tecla'); pintarReloj();
}
function relojGraf(c) { RELOJ_GRAF = c; hap('tecla'); pintarReloj(); }
// Ese día contra tu promedio de los 30 días de antes (sin contarlo)
function garminVsAntes(campo, k) {
  const d = garminDia(k), v = d && d[campo];
  if (typeof v !== 'number') return null;
  const antes = ((GARMIN && GARMIN.dias) || []).filter(x => x.f < k && difDias(x.f, k) <= 30 && typeof x[campo] === 'number').map(x => x[campo]);
  if (antes.length < 3) return null;
  const p = antes.reduce((a, b) => a + b, 0) / antes.length;
  if (!p) return null;
  const pct = Math.round((v - p) / p * 100), arriba = G_DATO[campo] ? G_DATO[campo].arriba : null;
  return { pct: pct, bien: Math.abs(pct) < 5 || arriba === null ? null : (pct > 0) === arriba };
}
function vsTexto(r) {
  if (!r) return '';
  return html`<span class="vs${r.bien === true ? ' bien' : r.bien === false ? ' mal' : ''}">${Math.abs(r.pct) < 5 ? 'como siempre' : (r.pct > 0 ? '+' : '') + r.pct + ' %'}</span>`;
}
const etiquetaEstres = v => v <= 25 ? 'descansado' : v <= 50 ? 'bajo' : v <= 75 ? 'medio' : 'alto';
// La carátula: Body Battery en el aro de afuera, los pasos contra tu meta en el de adentro
function caraReloj(d, k) {
  const R1 = 96, R2 = 80, C1 = 2 * Math.PI * R1, C2 = 2 * Math.PI * R2;
  const bb = d && typeof d.bbmax === 'number' ? Math.max(0, Math.min(100, d.bbmax)) : null;
  const pa = d && typeof d.pasos === 'number' ? Math.min(1, d.pasos / META_PASOS()) : null;
  const aro = (r, c, pct, cls) => html`<circle cx="110" cy="110" r="${r}" class="aro-f"/>` + (pct ? html`<circle cx="110" cy="110" r="${r}" class="${cls}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 110 110)"/>` : '');
  return html`<div class="cara"><svg viewBox="0 0 220 220" role="img" aria-label="Body Battery ${bb === null ? 'sin dato' : bb}">${crudo(aro(R1, C1, bb === null ? 0 : bb / 100, 'aro-bb') + aro(R2, C2, pa || 0, 'aro-pasos'))}</svg>` +
    html`<div class="centro"><small>${k === hoy() ? 'Hoy' : k === sumarDias(hoy(), -1) ? 'Ayer' : diaCorto(k)}</small><b class="num">${bb === null ? '—' : bb}</b><span>Body Battery</span>` +
    html`<em class="num">${d && typeof d.pasos === 'number' ? num0(d.pasos) + ' pasos' : ''}</em></div></div>`;
}
// Un renglón del reloj: nombre a la izquierda; valor y cómo va contra tu promedio a la derecha
function filaReloj(nombre, valor, extra) {
  return html`<div class="rf"><span>${nombre}</span><b class="num">${valor}</b>${extra ? crudo(extra) : ''}</div>`;
}
function secReloj(titulo, filas) {
  const f = filas.filter(Boolean);
  return f.length ? html`<div class="card rsec"><div class="t1">${titulo}</div>${f.map(crudo)}</div>` : '';
}
function pintarReloj() {
  if (!$('vReloj')) return;
  setTimeout(() => garminActualizar(false), 0);
  if (!GARMIN || !(GARMIN.dias || []).length) {
    $('vReloj').innerHTML = html`<div class="card"><div class="t1">${GARMIN_CARGANDO ? 'Trayendo tus datos del reloj…' : 'Aún no llegan datos del reloj'}</div>` +
      html`<div class="muted" style="margin-top:4px">${GARMIN_ERROR || 'Tu hoja "Garmin 2026" se sincroniza sola cada 4 horas.'}</div></div>`;
    return;
  }
  const ks = garminDiasK();
  if (!ks.includes(RELOJ_DIA)) RELOJ_DIA = ks.includes(hoy()) ? hoy() : ks[ks.length - 1];
  const k = RELOJ_DIA, d = garminDia(k) || {}, i = ks.indexOf(k), n = c => typeof d[c] === 'number';
  const sinc = GARMIN.estado && GARMIN.estado.ultima ? 'Sincronizado ' + ddmm(String(GARMIN.estado.ultima).slice(0, 10)) + ' ' + String(GARMIN.estado.ultima).slice(11, 16) : '';
  let h = html`<div class="reloj-top"><button class="flecha" ${on('relojDia', -1)}${i <= 0 ? ' disabled' : ''} aria-label="Día anterior">‹</button>` +
    caraReloj(d, k) + html`<button class="flecha" ${on('relojDia', 1)}${i >= ks.length - 1 ? ' disabled' : ''} aria-label="Día siguiente">›</button></div>` +
    html`<div class="reloj-sinc"><span>${sinc}${GARMIN_CARGANDO ? ' · actualizando…' : ''}</span><button class="link" ${on('garminSincronizar')}>${GARMIN_CARGANDO ? '…' : 'Traer ahora'}</button></div>`;
  if (GARMIN_ERROR) h += html`<div class="tip baja">${GARMIN_ERROR}</div>`;
  if (GARMIN.estado && GARMIN.estado.ok === false) h += html`<div class="tip baja">Tu hoja avisa: ${GARMIN.estado.detalle}</div>`;
  // Los 4 datos que más miras, como las complicaciones del reloj
  const comp = (c, valor, sub) => html`<div class="comp-r"><span>${G_DATO[c].t}</span><b class="num">${valor}</b>${crudo(sub || vsTexto(garminVsAntes(c, k)))}</div>`;
  h += html`<div class="comps">${comp('sueno', n('sueno') ? horasTxt(d.sueno) : '—', n('psueno') ? html`<span class="vs">puntaje ${d.psueno}</span>` : '')}` +
    html`${comp('hrv', n('hrv') ? num0(d.hrv) + ' ms' : '—')}${comp('fcr', n('fcr') ? num0(d.fcr) : '—')}` +
    html`${comp('estres', n('estres') ? num0(d.estres) : '—', n('estres') ? html`<span class="vs">${etiquetaEstres(d.estres)}</span>` : '')}</div>`;
  // Sueño por etapas
  if (n('sueno')) {
    const et = [['prof', 'Profundo', 'e1'], ['lig', 'Ligero', 'e2'], ['rem', 'REM', 'e3'], ['desp', 'Despierto', 'e4']].filter(x => n(x[0]) && d[x[0]] > 0);
    const tot = et.reduce((a, x) => a + d[x[0]], 0);
    h += html`<div class="card rsec"><div class="row between"><div class="t1">Sueño</div><b class="num">${horasTxt(d.sueno)}${n('psueno') ? ' · ' + d.psueno + ' pts' : ''}</b></div>` +
      (tot ? html`<div class="etapas">${et.map(x => html`<i class="${x[2]}" style="width:${d[x[0]] / tot * 100}%"></i>`)}</div>` +
        html`<div class="leyenda">${et.map(x => html`<span><i class="${x[2]}"></i>${x[1]} ${horasTxt(d[x[0]])}</span>`)}</div>` : '') + '</div>';
  }
  const est = d.hrve ? HRV_ESTADO[d.hrve] || d.hrve : '';
  h += secReloj('Corazón', [
    n('fcr') && filaReloj('FC en reposo', num0(d.fcr) + ' ppm', vsTexto(garminVsAntes('fcr', k))),
    n('fcm') && filaReloj('FC máxima del día', num0(d.fcm) + ' ppm'),
    n('hrv') && filaReloj('HRV de la noche', num0(d.hrv) + ' ms', vsTexto(garminVsAntes('hrv', k))),
    n('hrvs') && filaReloj('HRV, promedio de 7 noches', num0(d.hrvs) + ' ms'),
    est && filaReloj('Estado de tu HRV', est)]);
  h += secReloj('Energía y estrés', [
    n('bbmax') && filaReloj('Body Battery máxima', num0(d.bbmax), vsTexto(garminVsAntes('bbmax', k))),
    n('bbmin') && filaReloj('Body Battery mínima', num0(d.bbmin)),
    n('bbc') && filaReloj('Se cargó', '+' + num0(d.bbc)),
    n('bbg') && filaReloj('Se gastó', '−' + num0(d.bbg)),
    n('estres') && filaReloj('Estrés promedio', num0(d.estres) + ' · ' + etiquetaEstres(d.estres), vsTexto(garminVsAntes('estres', k)))]);
  h += secReloj('Actividad del día', [
    n('pasos') && filaReloj('Pasos', num0(d.pasos) + (k === hoy() ? ' (van)' : ''), html`<span class="vs${d.pasos >= META_PASOS() ? ' bien' : ''}">meta ${num0(META_PASOS())}</span>`),
    n('pisos') && filaReloj('Pisos subidos', num0(d.pisos)),
    n('mint') && filaReloj('Minutos intensos', num0(d.mint)),
    n('kcala') && filaReloj('Kcal activas', num0(d.kcala)),
    n('kcalt') && filaReloj('Kcal totales', num0(d.kcalt))]);
  h += secReloj('Respiración y oxígeno', [
    n('resp') && filaReloj('Respiración promedio', G_DATO.resp.f(d.resp)),
    n('spo2') && filaReloj('SpO2 promedio', num0(d.spo2) + ' %')]);
  // Condición: VO2 max y peso son lentos; se muestra el último que haya (aunque no sea de este día)
  const vo2 = garminSerie('vo2', 90), pesoG = garminSerie('peso', 90);
  const vo2u = vo2.length ? vo2[vo2.length - 1] : null, vo2a = vo2u ? vo2.find(x => difDias(x.k, vo2u.k) <= 30) : null;
  h += secReloj('Condición', [
    vo2u && filaReloj('VO2 max', vo2u.v.toFixed(1), vo2a && vo2a.k !== vo2u.k ? html`<span class="vs${vo2u.v >= vo2a.v ? ' bien' : ' mal'}">${vo2u.v >= vo2a.v ? '+' : ''}${(Math.round((vo2u.v - vo2a.v) * 10) / 10)} en 30 días</span>` : ''),
    pesoG.length && filaReloj('Peso (báscula Garmin)', pesoG[pesoG.length - 1].v.toFixed(1) + ' kg', html`<span class="vs">${ddmm(pesoG[pesoG.length - 1].k)}</span>`)]);
  // Actividades de ese día
  const actDia = (GARMIN.actividades || []).filter(a => a.f === k);
  if (actDia.length) h += html`<h2>Actividades del día</h2><div class="card">${actDia.map(tarjetaActividad).map(crudo)}</div>`;
  // Tendencia: eliges el dato y ves 30 días
  const disp = Object.keys(G_DATO).filter(c => garminSerie(c, 30).length >= 2);
  if (!disp.includes(RELOJ_GRAF)) RELOJ_GRAF = disp[0];
  if (RELOJ_GRAF) {
    const s = garminSerie(RELOJ_GRAF, 30), p7 = garminProm(RELOJ_GRAF, 7, false), D = G_DATO[RELOJ_GRAF];
    h += html`<h2>Últimos 30 días</h2><div class="pills reloj-pills">${disp.map(c => html`<button class="${c === RELOJ_GRAF ? 'on' : ''}" ${on('relojGraf', String(c))}>${G_DATO[c].t}</button>`)}</div>` +
      html`<div class="card chart"><div class="row between"><div class="t1">${D.t}</div>${p7 !== null ? html`<span class="pill num">7 días: ${D.f(p7)}</span>` : ''}</div>${linea(s, false, 'var(--cyan)')}</div>`;
    if (RELOJ_GRAF === 'pasos') { const sem = garminSemanas('pasos', 8); if (sem.length >= 2) h += html`<div class="card chart"><div class="t1">Pasos al día (promedio por semana)</div>${barras(sem)}</div>`; }
  }
  const act = (GARMIN.actividades || []).filter(a => a.f !== k).slice(0, 12);
  if (act.length) h += html`<h2>Actividades recientes</h2><div class="card">${act.map(tarjetaActividad).map(crudo)}</div>`;
  h += html`<div class="muted" style="text-align:center;font-size:12px;margin:10px 0">Datos de tu reloj por la Personal API oficial de Garmin (solo lectura). ` +
    html`No incluye Training Readiness ni Training Status: esos solo están en tu reloj y en Garmin Connect.</div>`;
  $('vReloj').innerHTML = h;
}
// Una actividad con todo lo que manda el reloj
function tarjetaActividad(a) {
  const datos = [a.km ? a.km + ' km' : '', a.min ? mmss(a.min * 60) : '', a.ritmo ? a.ritmo + '/km' : '', a.fc ? 'FC ' + Math.round(a.fc) + (a.fcm ? '/' + Math.round(a.fcm) : '') : '',
    a.kcal ? Math.round(a.kcal) + ' kcal' : '', a.carga ? 'carga ' + Math.round(a.carga) : ''].filter(Boolean);
  const efecto = [a.aer ? 'aeróbico ' + a.aer.toFixed(1) : '', a.ana ? 'anaeróbico ' + a.ana.toFixed(1) : ''].filter(Boolean);
  return html`<div class="garmin-act"><div style="flex:1;min-width:0"><div class="t1" style="font-size:15px">${nombreTipo(a.tipo)} · ${a.nom}</div>` +
    html`<div class="muted num">${diaCorto(a.f)} ${a.h}${datos.length ? ' · ' + datos.join(' · ') : ''}</div>` +
    (efecto.length ? html`<div class="muted" style="font-size:12.5px">Efecto ${efecto.join(' · ')}</div>` : '') + '</div>' +
    (a.aer ? html`<span class="pill num" title="Efecto aeróbico">${a.aer.toFixed(1)}</span>` : '') + '</div>';
}
function estadoHrv() {
  const u = garminUltimo('hrv'), d = ((GARMIN && GARMIN.dias) || []).find(x => x.f === (u && u.k));
  const est = d && d.hrve ? HRV_ESTADO[d.hrve] || d.hrve : '';
  return (est ? 'Estado de tu HRV: ' + est + '. ' : '') + (d && d.hrvs ? 'Promedio de 7 noches: ' + Math.round(d.hrvs) + ' ms.' : '');
}
function garminSemanas(campo, n) {
  const dias = ((GARMIN && GARMIN.dias) || []).filter(x => typeof x[campo] === 'number' && x.f < hoy());
  const lunes = k => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return claveDia(d); };
  const grupos = {};
  dias.forEach(x => { const l = lunes(x.f); (grupos[l] = grupos[l] || []).push(x[campo]); });
  return Object.keys(grupos).sort().slice(-n).map(l => ({ d: ddmm(l), km: Math.round(grupos[l].reduce((a, b) => a + b, 0) / grupos[l].length) }));
}
// Para Progreso › Semana (Hábitos) y el reporte del domingo
function kpisGarmin() {
  if (!garminListo() || !GARMIN) return '';
  const s = garminProm('sueno', 7, false), v = garminProm('hrv', 7, false);
  return html`${s !== null ? kpi(horasTxt(s), 'Sueño promedio', 'Reloj · 7 noches', s >= 7) : ''}${v !== null ? kpi(Math.round(v) + ' ms', 'HRV promedio', 'Reloj · 7 noches', true) : ''}`;
}
function lineasReporteGarmin() {
  if (!garminListo() || !GARMIN) return [];
  const s = garminProm('sueno', 7, false), v = garminProm('hrv', 7, false), f = garminProm('fcr', 7, false);
  return ['Reloj (7 días): sueño ' + (s === null ? '—' : horasTxt(s)) + ' · HRV ' + (v === null ? '—' : Math.round(v) + ' ms') + ' · FC reposo ' + (f === null ? '—' : Math.round(f))];
}
