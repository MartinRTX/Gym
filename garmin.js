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
    mandarSaludReloj();   // pasos y sueño a la pestaña Salud de tu hoja (app.js)
    actualizarWidgets(); programarAvisosReloj();   // v11.3: widget «Tu reloj» y avisos de dormir y de la semana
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
   manda como trote (uid "ga-<id de Garmin>", con pulso y nombre). El script no la repite: busca el uid, y si ese día ya hay
   una fila vieja de Health Connect (hc-…) con los mismos km completa ESA fila. Lo que anotaste a mano ese día no se toca.
   Desde la v11.2 Health Connect ya no manda trotes: el reloj es la única fuente. */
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

/* ===================== Pasos y sueño del reloj (v11.2: ya no salen de Health Connect) ===================== */
// Los últimos 8 días de tu hoja "Garmin 2026" (pestaña Diario): { ts, pasos: [{ k, v }], sueno: [{ k, h }] } o null sin reloj
function saludReloj() {
  if (!garminListo() || !GARMIN || !(GARMIN.dias || []).length) return null;
  const d = GARMIN.dias.slice(-8);
  return { ts: LS.get('gym_garmin_hora', 0),
    pasos: d.filter(x => typeof x.pasos === 'number' && x.pasos > 0).map(x => ({ k: x.f, v: Math.round(x.pasos) })),
    sueno: d.filter(x => typeof x.sueno === 'number' && x.sueno > 0).map(x => ({ k: x.f, h: Math.round(x.sueno * 10) / 10 })) };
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
let RELOJ_DIA = null, RELOJ_GRAF = 'sueno', RELOJ_TODAS = false;
function garminDia(k) { return ((GARMIN && GARMIN.dias) || []).find(x => x.f === k) || null; }
function garminDiasK() { return ((GARMIN && GARMIN.dias) || []).map(x => x.f).sort(); }
function relojDia(paso) {
  const ks = garminDiasK(), i = ks.indexOf(RELOJ_DIA);
  if (i < 0) return;
  RELOJ_DIA = ks[Math.max(0, Math.min(ks.length - 1, i + paso))]; hap('tecla'); pintarReloj();
}
function relojGraf(c) { RELOJ_GRAF = c; hap('tecla'); pintarReloj(); }
function relojTodas() { RELOJ_TODAS = !RELOJ_TODAS; hap('tecla'); pintarReloj(); }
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
  return html`<div class="cara"><svg viewBox="0 0 220 220" role="img" aria-label="Body Battery ${bb === null ? 'sin dato' : bb}">${crudo(aro(R1, C1, bb === null ? 0 : bb / 100, 'aro-bb ' + (bb >= 60 ? 'alto' : bb >= 30 ? 'medio' : 'bajo')) + aro(R2, C2, pa || 0, 'aro-pasos'))}</svg>` +
    html`<div class="centro"><small>${k === hoy() ? 'Hoy' : k === sumarDias(hoy(), -1) ? 'Ayer' : diaCorto(k)}</small><b class="num">${bb === null ? '—' : bb}</b><span>Body Battery</span>` +
    html`<em class="num">${d && typeof d.pasos === 'number' ? num0(d.pasos) + ' pasos' : ''}</em></div></div>`;
}
// Un renglón del reloj: nombre a la izquierda; valor y cómo va contra tu promedio a la derecha
function filaReloj(nombre, valor, extra, c) {
  return html`<div class="rf">${crudo(nombreQue(c, nombre))}<b class="num">${valor}</b>${extra ? crudo(extra) : ''}</div>`;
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
  const comp = (c, valor, sub) => html`<button class="comp-r" ${on('queEs', c)}><span>${G_DATO[c].t}<i aria-hidden="true">?</i></span><b class="num">${valor}</b>${crudo(sub || vsTexto(garminVsAntes(c, k)))}</button>`;
  h += html`<div class="comps">${comp('sueno', n('sueno') ? horasTxt(d.sueno) : '—', n('psueno') ? html`<span class="vs">puntaje ${d.psueno}</span>` : '')}` +
    html`${comp('hrv', n('hrv') ? num0(d.hrv) + ' ms' : '—')}${comp('fcr', n('fcr') ? num0(d.fcr) : '—')}` +
    html`${comp('estres', n('estres') ? num0(d.estres) : '—', n('estres') ? html`<span class="vs">${etiquetaEstres(d.estres)}</span>` : '')}</div>`;
  // v11.1 El agente: cómo vas ese día y qué hacer (con reglas al instante; la IA si la pides)
  h += tarjetaComoVas(k);
  h += tarjetaComplemento(k);   // v11.5: Readiness, Training Status y carga (complemento no oficial)
  // Sueño por etapas
  if (n('sueno')) {
    const et = [['prof', 'Profundo', 'e1'], ['lig', 'Ligero', 'e2'], ['rem', 'REM', 'e3'], ['desp', 'Despierto', 'e4']].filter(x => n(x[0]) && d[x[0]] > 0);
    const tot = et.reduce((a, x) => a + d[x[0]], 0);
    h += html`<div class="card rsec"><div class="row between"><div class="t1">${crudo(nombreQue('psueno', 'Sueño'))}</div><b class="num">${horasTxt(d.sueno)}${n('psueno') ? ' · ' + d.psueno + ' pts' : ''}</b></div>` +
      (tot ? html`<div class="etapas">${et.map(x => html`<i class="${x[2]}" style="width:${d[x[0]] / tot * 100}%"></i>`)}</div>` +
        html`<div class="leyenda">${et.map(x => html`<span><i class="${x[2]}"></i>${x[1]} ${horasTxt(d[x[0]])}</span>`)}</div>` +
        html`<div class="qs">${crudo(nombreQue('prof', 'Profundo'))}${crudo(nombreQue('rem', 'REM'))}</div>` : '') + '</div>';
  }
  const est = d.hrve ? HRV_ESTADO[d.hrve] || d.hrve : '';
  h += secReloj('Corazón', [
    n('fcr') && filaReloj('FC en reposo', num0(d.fcr) + ' ppm', vsTexto(garminVsAntes('fcr', k)), 'fcr'),
    n('fcm') && filaReloj('FC máxima del día', num0(d.fcm) + ' ppm', '', 'fcm'),
    n('hrv') && filaReloj('HRV de la noche', num0(d.hrv) + ' ms', vsTexto(garminVsAntes('hrv', k)), 'hrv'),
    n('hrvs') && filaReloj('HRV, promedio de 7 noches', num0(d.hrvs) + ' ms', '', 'hrvs'),
    est && filaReloj('Estado de tu HRV', est, '', 'hrvs')]);
  h += secReloj('Energía y estrés', [
    n('bbmax') && filaReloj('Body Battery máxima', num0(d.bbmax), vsTexto(garminVsAntes('bbmax', k)), 'bbmax'),
    n('bbmin') && filaReloj('Body Battery mínima', num0(d.bbmin), '', 'bbmin'),
    n('bbc') && filaReloj('Se cargó', '+' + num0(d.bbc)),
    n('bbg') && filaReloj('Se gastó', '−' + num0(d.bbg)),
    n('estres') && filaReloj('Estrés promedio', num0(d.estres) + ' · ' + etiquetaEstres(d.estres), vsTexto(garminVsAntes('estres', k)), 'estres')]);
  h += secReloj('Actividad del día', [
    n('pasos') && filaReloj('Pasos', num0(d.pasos) + (k === hoy() ? ' (van)' : ''), html`<span class="vs${d.pasos >= META_PASOS() ? ' bien' : ''}">meta ${num0(META_PASOS())}</span>`, 'pasos'),
    n('pisos') && filaReloj('Pisos subidos', num0(d.pisos), '', 'pisos'),
    n('mint') && filaReloj('Minutos intensos', num0(d.mint), '', 'mint'),
    n('kcala') && filaReloj('Kcal activas', num0(d.kcala), '', 'kcala'),
    n('kcalt') && filaReloj('Kcal totales', num0(d.kcalt))]);
  h += secReloj('Respiración y oxígeno', [
    n('resp') && filaReloj('Respiración promedio', G_DATO.resp.f(d.resp), '', 'resp'),
    n('spo2') && filaReloj('SpO2 promedio', num0(d.spo2) + ' %', '', 'spo2')]);
  // Condición: VO2 max y peso son lentos; se muestra el último que haya (aunque no sea de este día)
  const vo2 = garminSerie('vo2', 90), pesoG = garminSerie('peso', 90);
  const vo2u = vo2.length ? vo2[vo2.length - 1] : null, vo2a = vo2u ? vo2.find(x => difDias(x.k, vo2u.k) <= 30) : null;
  h += secReloj('Condición', [
    vo2u && filaReloj('VO2 max', vo2u.v.toFixed(1), vo2a && vo2a.k !== vo2u.k ? html`<span class="vs${vo2u.v >= vo2a.v ? ' bien' : ' mal'}">${vo2u.v >= vo2a.v ? '+' : ''}${(Math.round((vo2u.v - vo2a.v) * 10) / 10)} en 30 días</span>` : '', 'vo2'),
    pesoG.length && filaReloj('Peso (báscula Garmin)', pesoG[pesoG.length - 1].v.toFixed(1) + ' kg', html`<span class="vs">${ddmm(pesoG[pesoG.length - 1].k)}</span>`)]);
  h += tarjetaForma();
  // Actividades de ese día
  h += sesionFuerzaReloj(k);
  const fz = fuerzaReloj(k, fuerzaApp(k)), actDia = (GARMIN.actividades || []).filter(a => a.f === k && a !== fz);
  if (actDia.length) h += html`<h2>Actividades del día</h2><div class="card">${actDia.map(tarjetaActividad).map(crudo)}</div>`;
  // v11.3 Tus últimos 7 días contra los 7 de antes, con números
  h += tarjetaSemanaReloj();
  // Tendencia: eliges el dato y ves 30 días
  const disp = Object.keys(G_DATO).filter(c => garminSerie(c, 30).length >= 2);
  if (!disp.includes(RELOJ_GRAF)) RELOJ_GRAF = disp[0];
  if (RELOJ_GRAF) {
    const s = garminSerie(RELOJ_GRAF, 30), p7 = garminProm(RELOJ_GRAF, 7, false), D = G_DATO[RELOJ_GRAF];
    h += html`<h2>Últimos 30 días</h2><div class="pills reloj-pills">${disp.map(c => html`<button class="${c === RELOJ_GRAF ? 'on' : ''}" ${on('relojGraf', String(c))}>${G_DATO[c].t}</button>`)}</div>` +
      html`<div class="card chart"><div class="row between"><div class="t1">${crudo(nombreQue(RELOJ_GRAF === 'bbmax' ? 'bbmax' : RELOJ_GRAF, D.t))}</div>${p7 !== null ? html`<span class="pill num">7 días: ${D.f(p7)}</span>` : ''}</div>` +
      html`${linea(s, false, 'var(--cyan)', '', opcionesGraf(RELOJ_GRAF))}<div class="muted g-ayuda">Toca o desliza sobre la gráfica para ver el número de cada día.</div></div>`;
    if (RELOJ_GRAF === 'sueno') h += nochesReloj(7);
    if (RELOJ_GRAF === 'pasos') { const sem = garminSemanas('pasos', 8); if (sem.length >= 2) h += html`<div class="card chart"><div class="t1">Pasos al día (promedio por semana)</div>${barras(sem, { unidad: 'pasos' })}</div>`; }
  }
  // v12.10: solo las 3 más nuevas; «Ver todas» despliega el resto (antes salían todas y la pantalla no acababa)
  const act = (GARMIN.actividades || []).filter(a => a.f !== k), ver = RELOJ_TODAS ? act : act.slice(0, 3);
  if (act.length) h += html`<h2>Actividades recientes</h2><div class="card">${ver.map(tarjetaActividad).map(crudo)}${
    act.length > 3 ? html`<button class="btn ghost block reloj-todas" ${on('relojTodas')}>${RELOJ_TODAS ? 'Ver menos' : 'Ver todas (' + act.length + ')'}</button>` : ''}</div>`;
  h += html`<div class="muted" style="text-align:center;font-size:12px;margin:10px 0">Datos de tu reloj por la Personal API oficial de Garmin (solo lectura). ` +
    (GARMIN.estadoComplemento ? html`Readiness, Training Status, carga, «Tu forma» y el detalle de cada actividad llegan del complemento (no oficial).</div>`
      : html`No incluye Training Readiness ni Training Status (solo están en tu reloj); «Cómo vas» hace una lectura parecida con tu HRV, sueño, pulso y Body Battery.</div>`);
  $('vReloj').innerHTML = h;
}
/* ----- v11.1 El agente del reloj: cómo vas ese día, qué te recomienda y qué es cada dato ----- */
// Qué mide cada dato, qué es bueno y cómo mejorarlo (se abre al tocar su nombre)
const G_INFO = {
  sueno: { t: 'Sueño', que: 'Las horas que dormiste, contadas por el reloj con tu pulso y tu movimiento.', bueno: 'De 7 a 9 horas. Con menos de 6 se nota en la fuerza, el hambre y el ánimo.', mejora: 'La misma hora para dormir y despertar, sin pantalla los últimos 30 min y el cuarto oscuro y fresco.' },
  psueno: { t: 'Puntaje de sueño', que: 'Una calificación de 0 a 100 que junta cuánto dormiste, las etapas, el estrés de la noche y las veces que despertaste.', bueno: '80 o más es bueno; de 60 a 79, regular; menos de 60, pobre.', mejora: 'Más horas y menos interrupciones: cena 2–3 h antes y evita cafeína después de las 2 pm.' },
  prof: { t: 'Sueño profundo', que: 'La etapa en que el cuerpo se repara: aquí sale la mayor parte de la hormona del crecimiento, clave para el músculo.', bueno: 'Del 13 al 23 % de la noche (en 7 h, de 55 a 95 min).', mejora: 'Entrenar ayuda; el alcohol y cenar pesado lo reducen.' },
  rem: { t: 'Sueño REM', que: 'La etapa de los sueños: ordena la memoria y lo que aprendiste, incluida la técnica de los ejercicios.', bueno: 'Del 20 al 25 % de la noche. Se concentra al final: si te levantas antes, se pierde.', mejora: 'Dormir completo, sin recortar la última hora.' },
  hrv: { t: 'HRV', que: 'La variabilidad de tu pulso mientras duermes: cuánto cambia el tiempo entre latido y latido. Más variación quiere decir un sistema nervioso descansado.', bueno: 'No hay un número bueno para todos: se compara contra TU promedio. Una baja de 10 % o más indica cansancio, estrés, alcohol o que se viene un resfriado.', mejora: 'Dormir bien, no tomar alcohol, hidratarte y no encadenar muchos días pesados.' },
  hrvs: { t: 'HRV de 7 noches', que: 'El promedio de tu HRV de la última semana. Se mueve lento y dice la tendencia, no un mal día.', bueno: 'Estable o subiendo. Si baja varios días, tu cuerpo pide una semana más ligera.', mejora: 'Lo mismo que la HRV: sueño, descanso y menos estrés sostenido.' },
  fcr: { t: 'FC en reposo', que: 'Tus latidos por minuto en calma (los más bajos del día). Con mejor condición, el corazón bombea más en cada latido y late menos.', bueno: 'Entre 50 y 70 es lo común en alguien activo. Importa más el cambio: 5 ppm arriba de tu promedio es señal de cansancio o enfermedad.', mejora: 'Cardio suave constante (trote fácil), dormir bien y menos alcohol.' },
  fcm: { t: 'FC máxima del día', que: 'El pulso más alto que marcó el reloj ese día, normalmente entrenando.', bueno: 'Depende de lo que hiciste; sirve para ver qué tan fuerte fue tu entrenamiento.', mejora: 'No es algo que mejorar: es una referencia del esfuerzo.' },
  bbmax: { t: 'Body Battery', que: 'Tu energía de 0 a 100, calculada con tu HRV, estrés, sueño y actividad. Se carga al dormir y descansar, y se gasta con estrés y ejercicio.', bueno: 'Despertar arriba de 70 es buena carga; abajo de 50, llegas cansado al día.', mejora: 'Dormir más, momentos de calma durante el día y no entrenar fuerte varios días seguidos con la batería baja.' },
  bbmin: { t: 'Body Battery mínima', que: 'Lo más bajo que llegó tu energía ese día.', bueno: 'Llegar a la noche arriba de 15–20 ayuda a recargar mejor.', mejora: 'Pausas cortas y no sumar estrés tarde.' },
  estres: { t: 'Estrés', que: 'De 0 a 100, sale de tu HRV en el día. Incluye el estrés del cuerpo (digestión, cafeína, enfermedad), no solo el mental.', bueno: '0–25 descansado, 26–50 bajo, 51–75 medio, 76–100 alto. Un promedio abajo de 35 es bueno.', mejora: 'Respiración lenta 5 min (4 s adentro, 6 s afuera), caminar y menos cafeína.' },
  pasos: { t: 'Pasos', que: 'Todo lo que caminaste en el día. Junto con el gym, es lo que más quema grasa sin cansarte.', bueno: '7,000–10,000 al día se asocian con mejor salud. Tu meta está en Ajustes.', mejora: 'Caminar 10 min después de comer y en las pausas del trabajo (estás sentado de 8 a 5).' },
  mint: { t: 'Minutos intensos', que: 'Minutos con el pulso arriba de lo normal (moderados cuentan 1, vigorosos cuentan doble).', bueno: 'La OMS recomienda 150 a la semana (unos 22 al día).', mejora: 'Tus trotes y el gym ya suman; una caminata rápida también cuenta.' },
  kcala: { t: 'Kcal activas', que: 'Las calorías que quemaste moviéndote (sin contar las de estar en reposo).', bueno: 'Sirven para comparar días; el reloj suele exagerarlas un poco.', mejora: 'Más pasos y más movimiento; no las uses para comer de más.' },
  pisos: { t: 'Pisos subidos', que: 'Escaleras o subidas que el reloj detecta con su barómetro (unos 3 m cada piso).', bueno: '10 al día es una meta común.', mejora: 'Escaleras en vez de elevador.' },
  resp: { t: 'Respiración', que: 'Cuántas veces respiras por minuto, en promedio (sobre todo dormido).', bueno: 'De 12 a 20 es normal. Si sube 2 o más sobre lo tuyo, puede ser cansancio o que te vas a enfermar.', mejora: 'Es una alerta, no una meta.' },
  spo2: { t: 'SpO2', que: 'El oxígeno en tu sangre, medido con luz en la muñeca.', bueno: '95 % o más es normal. Una lectura baja aislada suele ser el reloj flojo; si se repite varias noches, consúltalo.', mejora: 'Usa el reloj ajustado al dormir para que lea bien.' },
  vo2: { t: 'VO2 max', que: 'El máximo oxígeno que tu cuerpo usa por minuto y por kilo: tu condición cardiovascular. El reloj lo estima con tus carreras.', bueno: 'Para hombre de 20–29: 42–46 es bueno, 47–51 excelente y arriba de 52 superior.', mejora: 'Trote fácil la mayor parte de la semana y una sesión de intervalos.' },
  aer: { t: 'Efecto aeróbico', que: 'De 0 a 5: cuánto mejoró tu condición (el corazón y la resistencia) esa actividad.', bueno: '2–2.9 mantiene, 3–3.9 mejora, 4–4.9 mejora mucho y 5 es excesivo.', mejora: 'Los trotes largos y constantes lo suben.' },
  carga: { t: 'Carga', que: 'Cuánto esfuerzo le costó a tu cuerpo la actividad (sale del pulso y la duración). Sirve para comparar entrenamientos entre sí.', bueno: 'Más no es mejor: lo sano es que tu carga de la semana suba poco a poco.', mejora: 'Alterna días pesados con días ligeros.' }
};
function queEs(c) {
  const I = G_INFO[c];
  if (!I) return;
  hap('tecla');
  const k = RELOJ_DIA || hoy(), d = garminDia(k) || {}, D = G_DATO[c];
  const serie = ((GARMIN && GARMIN.dias) || []).filter(x => x.f < k && difDias(x.f, k) <= 30 && typeof x[c] === 'number').map(x => x[c]);
  const fmt = D ? D.f : (c === 'prof' || c === 'rem' ? horasTxt : num0);
  const prom = serie.length >= 3 ? serie.reduce((a, b) => a + b, 0) / serie.length : null;
  const tuyo = typeof d[c] === 'number' ? html`<div class="sec2"><b>Tu número</b>${fmt(d[c])}${prom !== null ? ' · tu promedio de 30 días: ' + fmt(prom) +
    ' (de ' + fmt(Math.min.apply(null, serie)) + ' a ' + fmt(Math.max.apply(null, serie)) + ')' : ''}</div>` : '';
  const graf = D && garminSerie(c, 30).length >= 2;
  $('sheet').innerHTML = html`<div class="queEs"><div class="t2">${I.t}</div><div style="margin-top:6px;line-height:1.45">${I.que}</div>` + tuyo +
    html`<div class="sec2"><b>Qué es bueno</b>${I.bueno}</div><div class="sec2"><b>Cómo mejorarlo</b>${I.mejora}</div>` +
    html`<div class="acts">${graf ? html`<button class="btn ghost" ${on('verGrafReloj', c)}>Ver 30 días</button>` : ''}<button class="btn" ${on('cerrarModal')}>Listo</button></div></div>`;
  abrirModal();
}
function verGrafReloj(c) {
  cerrarModal(); RELOJ_GRAF = c; pintarReloj();
  const g = document.querySelector('#vReloj .reloj-pills');
  if (g) g.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
// El nombre de un dato que se puede tocar para saber qué es
const nombreQue = (c, t) => G_INFO[c] ? html`<button class="qe" ${on('queEs', c)}>${t || G_INFO[c].t}<i aria-hidden="true">?</i></button>` : html`<span>${t}</span>`;

/* ----- La sesión de fuerza de ese día: los músculos los dice la app (lo que anotaste) y el reloj suma pulso y energía ----- */
const ES_FUERZA = /strength|fitness_equipment|hiit|indoor_cardio/i;
function fuerzaApp(k) {
  if (k === hoy()) {
    const log = sesion().log.filter(l => !esPar(l.name));
    if (log.length) {
      const z = zonasHoy(), ts = log.map(l => l.ts || 0).filter(Boolean), hm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
      const s = sesion();
      return { k: k, g: grupoDeHoy(), ej: log.length, series: log.reduce((a, l) => a + l.sets.filter(x => x.t !== 'C' && x.r > 0).length, 0),
        ini: s.start ? hm(s.start) : ts.length ? hm(Math.min.apply(null, ts)) : '', fin: ts.length ? hm(Math.max.apply(null, ts)) : '', z: z };
    }
  }
  return (((DATA && DATA.resumen) || {}).fuerzaDias || []).find(x => x.k === k) || null;
}
const minutosDe = hm => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
// La actividad de fuerza del reloj que va con tu sesión de la app (la más cercana a la hora en que empezaste)
function fuerzaReloj(k, app) {
  const l = ((GARMIN && GARMIN.actividades) || []).filter(a => a.f === k && ES_FUERZA.test(a.tipo || ''));
  if (l.length < 2 || !app || minutosDe(app.ini) === null) return l[0] || null;
  const ini = minutosDe(app.ini);
  return l.slice().sort((a, b) => Math.abs((minutosDe(a.h) || 0) - ini) - Math.abs((minutosDe(b.h) || 0) - ini))[0];
}
// Tu carga promedio en las sesiones de fuerza del reloj (30 días antes de ese día)
function cargaFuerzaProm(k) {
  const l = ((GARMIN && GARMIN.actividades) || []).filter(a => a.f < k && difDias(a.f, k) <= 30 && ES_FUERZA.test(a.tipo || '') && a.carga);
  return l.length >= 2 ? l.reduce((s, a) => s + a.carga, 0) / l.length : null;
}
function sesionFuerzaReloj(k) {
  const app = fuerzaApp(k), a = fuerzaReloj(k, app);
  if (!app && !a) return '';
  let h = html`<h2>Tu sesión de fuerza</h2><div class="card fuerza-r">`;
  if (app) {
    const top = Object.keys(app.z || {}).filter(m => app.z[m] >= 1).sort((x, y) => app.z[y] - app.z[x]);
    h += html`<div class="row between"><div><div class="t1">${app.g} · ${app.ej} ${app.ej === 1 ? 'ejercicio' : 'ejercicios'}</div>` +
      html`<div class="muted num">${app.series} series efectivas${app.ini ? ' · ' + app.ini + (app.fin && app.fin !== app.ini ? '–' + app.fin : '') : ''} · de la app</div></div></div>` +
      html`<div class="cuerpo mini">${svgCuerpo(app.z || {}, false, (m, v) => 'mz' + zonaHoyZ(v, m), () => '')}${svgCuerpo(app.z || {}, true, (m, v) => 'mz' + zonaHoyZ(v, m), () => '')}</div>` +
      (top.length ? html`<div class="muted" style="font-size:12.5px">${top.slice(0, 6).map(m => zn(m) + ' ' + fmtSer(app.z[m])).join(' · ')}</div>` : '');
  }
  if (a) {
    const p = cargaFuerzaProm(k), vs = p && a.carga ? Math.round((a.carga - p) / p * 100) : null;
    const dato = (c, t, v) => html`<div><b class="num">${v}</b>${crudo(c ? nombreQue(c, t) : html`<span>${t}</span>`)}</div>`;
    h += html`<div class="datos4 reloj-fz">${dato('', 'minutos', a.min ? Math.round(a.min) : '—')}${dato('', 'pulso', a.fc ? Math.round(a.fc) + (a.fcm ? '/' + Math.round(a.fcm) : '') : '—')}` +
      html`${dato('kcala', 'kcal', a.kcal ? Math.round(a.kcal) : '—')}${dato('carga', 'carga', a.carga ? Math.round(a.carga) : '—')}</div>` +
      html`<div class="muted" style="font-size:12.5px">${a.nom || 'Fuerza'} · ${a.h}${a.aer ? ' · efecto aeróbico ' + a.aer.toFixed(1) : ''}${vs !== null ? ' · carga ' + (vs >= 0 ? '+' : '') + vs + ' % vs tus sesiones de fuerza' : ''}</div>`;
  }
  if (app && !a) h += html`<div class="tip" style="margin:10px 0 0">No la grabaste en el reloj. Inicia «Fuerza» en tu Garmin al empezar y aquí se suman tu pulso, calorías y carga.</div>`;
  if (a && !app) h += html`<div class="tip" style="margin:10px 0 0">El reloj grabó fuerza, pero en la app no hay series de ese día: los músculos salen de lo que anotas en la app.</div>`;
  return h + '</div>';
}

/* ----- Cómo vas: la lectura del día con reglas (al instante y sin señal) ----- */
function lecturaReloj(k) {
  const d = garminDia(k) || {}, n = c => typeof d[c] === 'number', esHoy = k === hoy();
  const puntos = [], reco = [];
  let malos = 0, buenos = 0;
  const punto = (c, tono, txt) => { puntos.push({ c: c, tono: tono, txt: txt }); if (tono === 'mal') malos++; if (tono === 'bien') buenos++; };
  const hrv = garminVsAntes('hrv', k);
  if (n('hrv') && hrv) {
    if (hrv.pct <= -10) punto('hrv', 'mal', 'Tu HRV de ' + num0(d.hrv) + ' ms está ' + Math.abs(hrv.pct) + ' % abajo de tu promedio: tu cuerpo trae cansancio o estrés.');
    else if (hrv.pct >= 5) punto('hrv', 'bien', 'Tu HRV de ' + num0(d.hrv) + ' ms está ' + hrv.pct + ' % arriba de tu promedio: te recuperaste bien.');
    else punto('hrv', '', 'Tu HRV de ' + num0(d.hrv) + ' ms está en tu rango normal.');
  } else if (d.hrve === 'LOW' || d.hrve === 'POOR' || d.hrve === 'UNBALANCED') punto('hrv', 'mal', 'El reloj marca tu HRV como ' + (HRV_ESTADO[d.hrve] || '').toLowerCase() + ': vas con carga acumulada.');
  if (n('sueno')) {
    if (d.sueno < 6) punto('sueno', 'mal', 'Dormiste ' + horasTxt(d.sueno) + ': menos de 6 h pega en la fuerza, el hambre y el ánimo.');
    else if (d.sueno < 7) punto('sueno', '', 'Dormiste ' + horasTxt(d.sueno) + ': te faltó poco para las 7 h.');
    else punto('sueno', 'bien', 'Dormiste ' + horasTxt(d.sueno) + (n('psueno') ? ' con puntaje de ' + d.psueno : '') + ': buena noche.');
  }
  const fp = ((GARMIN && GARMIN.dias) || []).filter(x => x.f < k && difDias(x.f, k) <= 30 && typeof x.fcr === 'number').map(x => x.fcr);
  if (n('fcr') && fp.length >= 3) {
    const dif = Math.round(d.fcr - fp.reduce((a, b) => a + b, 0) / fp.length);
    if (dif >= 4) punto('fcr', 'mal', 'Tu pulso en reposo (' + num0(d.fcr) + ') va ' + dif + ' ppm arriba de lo tuyo: señal de cansancio, poca agua o que te vas a enfermar.');
    else if (dif <= -2) punto('fcr', 'bien', 'Tu pulso en reposo (' + num0(d.fcr) + ') está ' + Math.abs(dif) + ' ppm abajo de lo tuyo: buena señal.');
  }
  if (n('bbmax')) {
    if (d.bbmax < 50) punto('bbmax', 'mal', 'Tu Body Battery solo llegó a ' + num0(d.bbmax) + ': ' + (esHoy ? 'empiezas' : 'empezaste') + ' el día con poca energía.');
    else if (d.bbmax >= 75) punto('bbmax', 'bien', 'Body Battery en ' + num0(d.bbmax) + ': ' + (esHoy ? 'traes' : 'traías') + ' la pila cargada.');
  }
  if (n('estres') && d.estres > 50) punto('estres', 'mal', 'Estrés promedio de ' + num0(d.estres) + ' (' + etiquetaEstres(d.estres) + '): tu cuerpo estuvo en alerta buena parte del día.');
  const hora = new Date().getHours(), meta = META_PASOS();
  if (n('pasos') && (!esHoy || hora >= HORA_PASOS)) {
    if (d.pasos >= meta) punto('pasos', 'bien', num0(d.pasos) + ' pasos: cumpliste tu meta de ' + num0(meta) + '.');
    else if (d.pasos < meta * 0.6) punto('pasos', '', 'Solo ' + num0(d.pasos) + ' pasos de ' + num0(meta) + '.');
  }
  // La sesión de fuerza: la carga que marcó el reloj contra tus sesiones de fuerza
  const app = fuerzaApp(k), a = fuerzaReloj(k, app), cp = cargaFuerzaProm(k);
  if (a && a.carga && cp) {
    const vs = Math.round((a.carga - cp) / cp * 100);
    if (Math.abs(vs) >= 15) punto('carga', '', 'Tu sesión de ' + (app ? app.g : 'fuerza') + ' costó ' + (vs > 0 ? vs + ' % más' : Math.abs(vs) + ' % menos') + ' carga que tus sesiones de fuerza (' + Math.round(a.carga) + ').');
  }
  const rec = puntos.filter(p => ['hrv', 'sueno', 'fcr', 'bbmax'].includes(p.c));
  const recMal = rec.filter(p => p.tono === 'mal').length, recBien = rec.filter(p => p.tono === 'bien').length;
  const estado = recMal >= 2 ? 'cuidado' : recMal === 1 || !recBien ? 'normal' : 'bien';
  const pendiente = rec.find(p => p.tono === 'mal');
  const titulo = esHoy
    ? (estado === 'cuidado' ? 'Hoy toca ir suave' : estado === 'bien' ? 'Recuperado: buen día para apretar' : pendiente ? 'Bien, con un ojo en tu ' + G_INFO[pendiente.c].t.toLowerCase() : 'Día normal')
    : (estado === 'cuidado' ? 'Ese día llegaste cansado' : estado === 'bien' ? 'Ese día llegaste recuperado' : 'Un día normal');
  // Qué hacer
  if (esHoy) {
    const entrena = (DATA.dias || [1, 2, 3, 4, 5]).includes(new Date().getDay()), g = grupoDeHoy();
    if (app) reco.push(estado === 'cuidado' ? 'Ya entrenaste: lo que más suma ahora es llegar a tu proteína y descansar.' : 'Ya entrenaste ' + app.g + ': cierra con tu proteína y una buena noche.');
    else if (entrena) reco.push(estado === 'cuidado' ? 'Hoy toca ' + g + ': usa el mismo peso que la vez pasada, deja 2–3 en reserva y si trotas que sea suave.'
      : estado === 'bien' ? 'Hoy toca ' + g + ': buen día para buscar +1 rep o subir peso en lo principal.' : 'Hoy toca ' + g + ': entrena normal, sin buscar récord en lo pesado.');
    else reco.push(estado === 'cuidado' ? 'Hoy descansas: perfecto, tu cuerpo lo necesita. Camina un poco y duerme temprano.' : 'Hoy descansas: una caminata o trote suave te ayuda a recuperar.');
    if (n('sueno') && d.sueno < 7) reco.push('Esta noche acuéstate 30 min antes para llegar a 7 h.');
    if (n('pasos') && hora >= 15 && d.pasos < meta) reco.push('Te faltan ' + num0(meta - d.pasos) + ' pasos: unos ' + Math.ceil((meta - d.pasos) / 110) + ' min caminando.');
    if (n('estres') && d.estres > 50) reco.push('Antes de dormir: 5 min de respiración lenta (4 s adentro, 6 s afuera).');
  } else {
    const sig = garminDia(sumarDias(k, 1));
    if (estado === 'cuidado') reco.push('Cuando se junten 2 señales así, baja la intensidad ese día y prioriza dormir.');
    if (sig && typeof sig.hrv === 'number' && n('hrv')) reco.push('Al día siguiente tu HRV ' + (sig.hrv >= d.hrv ? 'subió' : 'bajó') + ' a ' + num0(sig.hrv) + ' ms.');
    if (app && a) reco.push('Entrenaste ' + app.g + ' (' + app.series + ' series) y el reloj lo midió: ' + Math.round(a.min || 0) + ' min con pulso promedio de ' + Math.round(a.fc || 0) + '.');
  }
  return { estado: estado, titulo: titulo, puntos: puntos, reco: reco };
}

/* ----- La IA del reloj (script 9.1): profundiza lo de arriba, con tu perfil y tu memoria ----- */
const relojIAlista = () => !!(DATA && DATA.ia && DATA.scriptVersion && versionNum(DATA.scriptVersion) >= versionNum('9.1'));
let RELOJ_IA_CARGANDO = '';
function paqueteRelojIA(k) {
  const d = garminDia(k) || {}, dia = {};
  Object.keys(d).forEach(c => {
    if (c === 'f' || d[c] === null || d[c] === undefined || d[c] === '') return;
    const x = { v: d[c] };
    if (typeof d[c] === 'number') {
      const antes = ((GARMIN && GARMIN.dias) || []).filter(y => y.f < k && difDias(y.f, k) <= 30 && typeof y[c] === 'number').map(y => y[c]);
      if (antes.length >= 3) x.prom30 = Math.round(antes.reduce((a, b) => a + b, 0) / antes.length * 10) / 10;
      x.ultimos7 = ((GARMIN && GARMIN.dias) || []).filter(y => y.f < k && difDias(y.f, k) <= 7 && typeof y[c] === 'number').map(y => y[c]);
    }
    dia[(G_INFO[c] && G_INFO[c].t) || c] = x;
  });
  const app = fuerzaApp(k), a = fuerzaReloj(k, app);
  const trotes = ((GARMIN && GARMIN.actividades) || []).filter(x => ES_CARRERA.test(x.tipo || '') && x.f <= k && difDias(x.f, k) <= 7).map(x => ({ f: x.f, km: x.km, ritmo: x.ritmo, fc: x.fc }));
  return { fecha: k, esHoy: k === hoy(), dia: dia,
    entreno: { toca_hoy: k === hoy() ? grupoDeHoy() : null, dias_de_gym: DATA.dias || null, fuerza: app ? { grupo: app.g, ejercicios: app.ej, series: app.series, zonas: app.z } : null,
      fuerza_reloj: a ? { min: a.min, fc: a.fc, fcm: a.fcm, kcal: a.kcal, carga: a.carga, carga_prom30: cargaFuerzaProm(k) } : null, trotes_7_dias: trotes, meta_pasos: META_PASOS() },
    actividades: ((GARMIN && GARMIN.actividades) || []).filter(x => x.f === k).map(x => ({ tipo: nombreTipo(x.tipo), h: x.h, km: x.km, min: x.min, fc: x.fc, carga: x.carga, aer: x.aer })),
    lectura: lecturaReloj(k).puntos.map(p => p.txt) };
}
const iaReloj = () => LS.get('gym_reloj_ia', {});
async function analizarRelojIA() {
  const k = RELOJ_DIA || hoy();
  if (RELOJ_IA_CARGANDO) return;
  if (!navigator.onLine) return toast('Necesitas señal para la IA');
  hap('tecla'); RELOJ_IA_CARGANDO = k; pintarReloj();
  try {
    const r = await conLimite(apiPost('relojIA', [paqueteRelojIA(k)]), 60000);
    const m = iaReloj(); m[k] = Object.assign({ hora: Date.now() }, r);
    // Solo se guardan los últimos 14 días que preguntaste
    Object.keys(m).sort().slice(0, -14).forEach(x => delete m[x]);
    LS.set('gym_reloj_ia', m); hap('ok');
  } catch (e) { toast('La IA no pudo: ' + String(e.message || e).slice(0, 80)); }
  RELOJ_IA_CARGANDO = '';
  if (TAB === 'Reloj') pintarReloj();
}
function tarjetaComoVas(k) {
  const L = lecturaReloj(k);
  if (!L.puntos.length) return '';
  const ESTADO = { bien: 'Bien', normal: 'Normal', cuidado: 'Ve suave' };
  let h = html`<div class="card comovas ${L.estado}"><div class="cv-top"><span class="cv-estado">${ESTADO[L.estado]}</span><span class="muted">${k === hoy() ? 'Cómo vas hoy' : 'Cómo fue ' + (k === sumarDias(hoy(), -1) ? 'ayer' : diaCorto(k))}</span></div>` +
    html`<div class="t2 cv-titulo">${L.titulo}</div><ul class="cv-puntos">${L.puntos.map(p => html`<li class="${p.tono}"><i></i><span>${p.txt} ${crudo(nombreQue(p.c, '¿Qué es?'))}</span></li>`)}</ul>`;
  if (L.reco.length) h += html`<div class="cv-reco"><b>${k === hoy() ? 'Qué te recomiendo' : 'Lo que deja ese día'}</b>${L.reco.map(r => html`<div>${r}</div>`)}</div>`;
  const ia = iaReloj()[k];
  if (ia && ia.titulo) {
    h += html`<div class="cv-ia"><div class="row between"><b>${ia.titulo}</b>${relojIAlista() ? html`<button class="link" ${on('analizarRelojIA')}>${RELOJ_IA_CARGANDO === k ? '…' : 'Otra vez'}</button>` : ''}</div>` +
      html`<div style="margin-top:4px;line-height:1.45">${ia.resumen}</div>` +
      (ia.puntos || []).map(p => html`<div class="cv-ia-p"><b>${p.dato}</b> ${p.texto}</div>`).join('') +
      (ia.recomendacion ? html`<div class="sec2"><b>Qué hacer</b>${ia.recomendacion}</div>` : '') +
      (ia.aprende ? html`<div class="sec2"><b>Aprende</b>${ia.aprende}</div>` : '') + '</div>';
  } else if (RELOJ_IA_CARGANDO === k) {
    h += html`<div class="cv-ia"><b>La IA está leyendo tu día…</b><div class="brillo linea-esq" style="width:92%;margin-top:10px"></div><div class="brillo linea-esq" style="width:76%"></div></div>`;
  } else if (relojIAlista()) {
    h += html`<button class="btn ghost cv-boton" ${on('analizarRelojIA')}>Que la IA lo analice a fondo</button>`;
  }
  return h + '</div>';
}
// Una actividad con todo lo que manda el reloj
function tarjetaActividad(a) {
  const datos = [a.km ? a.km + ' km' : '', a.min ? mmss(a.min * 60) : '', a.ritmo ? a.ritmo + '/km' : '', a.fc ? 'FC ' + Math.round(a.fc) + (a.fcm ? '/' + Math.round(a.fcm) : '') : '',
    a.kcal ? Math.round(a.kcal) + ' kcal' : '', a.carga ? 'carga ' + Math.round(a.carga) : ''].filter(Boolean);
  const efecto = [a.aer ? 'aeróbico ' + a.aer.toFixed(1) : '', a.ana ? 'anaeróbico ' + a.ana.toFixed(1) : ''].filter(Boolean);
  return html`<div class="garmin-act"><div style="flex:1;min-width:0"><div class="t1" style="font-size:15px">${nombreTipo(a.tipo)} · ${a.nom}</div>` +
    html`<div class="muted num">${diaCorto(a.f)} ${a.h}${datos.length ? ' · ' + datos.join(' · ') : ''}</div>` +
    (efecto.length ? html`<div class="muted" style="font-size:12.5px">Efecto ${efecto.join(' · ')}</div>` : '') + '</div>' +
    (a.aer ? html`<span class="pill num" title="Efecto aeróbico">${a.aer.toFixed(1)}</span>` : '') + '</div>' + detalleActividad(a.id);
}
function estadoHrv() {
  const u = garminUltimo('hrv'), d = ((GARMIN && GARMIN.dias) || []).find(x => x.f === (u && u.k));
  const est = d && d.hrve ? HRV_ESTADO[d.hrve] || d.hrve : '';
  return (est ? 'Estado de tu HRV: ' + est + '. ' : '') + (d && d.hrvs ? 'Promedio de 7 noches: ' + Math.round(d.hrvs) + ' ms.' : '');
}
/* ----- v11.3 Widget «Tu reloj» y avisos sugeridos del reloj ----- */
// Lo que muestra el widget: el último día con datos (hoy, o ayer si hoy aún no sincroniza)
function datosWidgetReloj() {
  if (!garminListo() || !GARMIN || !(GARMIN.dias || []).length) return null;
  const ks = garminDiasK(), k = ks.includes(hoy()) ? hoy() : ks[ks.length - 1], d = garminDia(k) || {}, n = c => typeof d[c] === 'number';
  let L = { estado: '', titulo: '' };
  try { L = lecturaReloj(k); } catch (e) { /* sin lectura: solo los números */ }
  return { dia: k, bb: n('bbmax') ? String(Math.round(d.bbmax)) : null, sueno: n('sueno') ? horasTxt(d.sueno).replace(' h ', ':') : null,
    hrv: n('hrv') ? String(Math.round(d.hrv)) : null, pasos: n('pasos') ? num0(d.pasos) : null,
    estado: L.puntos && L.puntos.length ? L.estado : '', titulo: L.titulo ? (k === hoy() ? '' : 'Ayer: ') + L.titulo : '' };
}
const AVISO_DORMIR = 100, AVISO_SEM_RELOJ = 107;   // dormir: ids 100 (dom) a 106 (sáb); los de proteína usan 80 a 86
// APK, a la hora que elegiste en Ajustes (horaAviso): «a dormir» las noches que vas corto de sueño (promedio de 7 noches < 7 h) y el domingo tu semana del reloj
function programarAvisosReloj() {
  if (!NATIVO) return;
  const ids = [0, 1, 2, 3, 4, 5, 6].map(d => ({ id: AVISO_DORMIR + d })).concat([{ id: AVISO_SEM_RELOJ }]);
  nativo('LocalNotifications', 'cancel', { notifications: ids }).then(() => {
    if (!garminListo() || !GARMIN) return;
    const ahora = new Date(), lista = [], p7 = garminProm('sueno', 7, false), u = garminUltimo('sueno');
    if (ajuste('avisoDormir', true) && p7 !== null && p7 < 7) for (let d = 0; d < 7; d++) {
      const f = new Date(); f.setDate(f.getDate() + d); aLaHora(f, 'avisoDormir');
      if (f <= ahora) continue;
      lista.push({ id: AVISO_DORMIR + f.getDay(), channelId: 'reloj', schedule: { at: f, allowWhileIdle: true }, title: 'Hora de ir apagando',
        body: 'Tu promedio de 7 noches es ' + horasTxt(p7) + (u ? ' (la última, ' + horasTxt(u.v) + ')' : '') + '. Acostarte ya te acerca a las 7 h que necesita tu músculo para recuperarse.', extra: { accion: 'reloj' } });
    }
    if (ajuste('avisoSemReloj', true)) {
      const dom = new Date(); dom.setDate(dom.getDate() + (7 - dom.getDay()) % 7); aLaHora(dom, 'avisoSemReloj');
      if (dom <= ahora) dom.setDate(dom.getDate() + 7);
      const filas = semanaReloj().filter(r => ['sueno', 'hrv', 'pasos', 'fcr'].includes(r.c));
      if (filas.length) lista.push({ id: AVISO_SEM_RELOJ, channelId: 'reloj', schedule: { at: dom, allowWhileIdle: true }, title: 'Tu semana en el reloj',
        body: filas.map(r => G_DATO[r.c].t.replace(' de la noche', '').replace(' en reposo', ' reposo') + ' ' + G_DATO[r.c].f(r.a) + (r.bien === true ? ' ↑' : r.bien === false ? ' ↓' : '')).join(' · ') + '. Toca para ver el detalle.',
        extra: { accion: 'reloj' } });
    }
    if (!lista.length) return;
    return nativo('LocalNotifications', 'createChannel', { id: 'reloj', name: 'Tu reloj', description: 'A dormir cuando vas corto de sueño y tu semana del reloj el domingo', importance: 3, visibility: 1 })
      .then(() => nativo('LocalNotifications', 'schedule', { notifications: lista }));
  });
}

/* ----- v11.3 Gráficas del reloj con números ----- */
// Cómo escribir cada dato en la gráfica y su meta (si tiene)
function opcionesGraf(c) {
  const D = G_DATO[c] || { f: num0 };
  const o = { f: D.f, fy: c === 'sueno' ? v => (Math.round(v * 10) / 10) + ' h' : c === 'pasos' || c === 'kcala' ? v => num0(v) : v => (Math.round(v * 10) / 10).toString() };
  if (c === 'sueno') { o.meta = 7; o.metaTxt = 'Meta 7 h'; }
  if (c === 'pasos') { o.meta = META_PASOS(); o.metaTxt = 'Meta ' + num0(META_PASOS()); }
  return o;
}
// Promedio de un dato entre hace "desde" y hace "hasta" días (días completos: sin hoy)
function promRango(campo, desde, hasta) {
  const ini = sumarDias(hoy(), -desde), fin = sumarDias(hoy(), -hasta);
  const v = ((GARMIN && GARMIN.dias) || []).filter(x => x.f >= ini && x.f <= fin && typeof x[campo] === 'number').map(x => x[campo]);
  return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
const SEMANA_RELOJ = ['sueno', 'psueno', 'hrv', 'fcr', 'bbmax', 'estres', 'pasos', 'mint'];
function semanaReloj() {
  return SEMANA_RELOJ.map(c => {
    const a = promRango(c, 7, 1), b = promRango(c, 14, 8);
    if (a === null) return null;
    const arriba = G_DATO[c].arriba, dif = b === null ? null : a - b, pct = b ? Math.round(dif / b * 100) : null;
    return { c: c, a: a, b: b, dif: dif, pct: pct, bien: pct === null || Math.abs(pct) < 3 || arriba === null ? null : (pct > 0) === arriba };
  }).filter(Boolean);
}
function tarjetaSemanaReloj() {
  const filas = semanaReloj();
  if (filas.length < 2) return '';
  const dif = r => {
    if (r.dif === null) return '';
    if (Math.abs(r.pct) < 3) return 'igual';
    const D = G_DATO[r.c], txt = r.c === 'sueno' ? Math.round(Math.abs(r.dif) * 60) + ' min' : D.f(Math.abs(r.dif)).replace(/^0 /, '');
    return (r.dif > 0 ? '+' : '−') + txt;
  };
  return html`<h2>Tu semana en el reloj</h2><div class="card rsem"><div class="rsem-h"><span></span><span>7 días</span><span>7 antes</span><span>Cambio</span></div>` +
    filas.map(r => html`<div class="rsem-f">${crudo(nombreQue(r.c, G_DATO[r.c].t))}<b class="num">${G_DATO[r.c].f(r.a)}</b>` +
      html`<span class="num muted">${r.b === null ? '—' : G_DATO[r.c].f(r.b)}</span><span class="num vs${r.bien === true ? ' bien' : r.bien === false ? ' mal' : ''}">${dif(r)}</span></div>`).join('') +
    html`<div class="muted" style="font-size:12px;margin-top:6px">Promedios de los últimos 7 días completos (sin hoy) contra los 7 de antes. Verde: va mejor; rojo: va peor.</div></div>`;
}
// Tus últimas noches por etapa, con las horas arriba de cada barra y la meta de 7 h
function nochesReloj(n) {
  const noches = ((GARMIN && GARMIN.dias) || []).filter(x => typeof x.sueno === 'number').slice(-n);
  if (noches.length < 2) return '';
  const W = 340, H = 160, pb = 20, pt = 22, base = H - pb, mx = Math.max(8, Math.max.apply(null, noches.map(x => x.sueno))) + 0.3;
  const bw = (W - 10) / noches.length, y = v => base - (base - pt) * v / mx;
  const ET = [['prof', 'e1'], ['lig', 'e2'], ['rem', 'e3'], ['desp', 'e4']];
  const desc = 'Sueño por noche: ' + noches.map(x => ddmm(x.f) + ' ' + horasTxt(x.sueno)).join(', ');
  let g = html`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${desc}">`;
  noches.forEach((x, i) => {
    const bx = 5 + i * bw + 5, ancho = bw - 10, etapas = ET.filter(e => typeof x[e[0]] === 'number' && x[e[0]] > 0);
    let tope = base;
    if (etapas.length) etapas.forEach(e => { const h = (base - pt) * x[e[0]] / mx; g += html`<rect class="${e[1]}" x="${bx}" y="${tope - h}" width="${ancho}" height="${h}"/>`; tope -= h; });
    else { g += html`<rect x="${bx}" y="${y(x.sueno)}" width="${ancho}" height="${base - y(x.sueno)}" rx="5" fill="var(--cyan)"/>`; tope = y(x.sueno); }
    const corto = x.sueno < 7;
    g += html`<text class="ax g-bar" x="${bx + ancho / 2}" y="${Math.min(tope, y(x.sueno)) - 5}" text-anchor="middle" style="fill:${corto ? 'var(--bad)' : 'var(--text)'}">${horasTxt(x.sueno).replace(' h ', ':')}</text>` +
      html`<text class="ax" x="${bx + ancho / 2}" y="${H - 5}" text-anchor="middle">${diaCorto(x.f).split(' ')[0]} ${ddmm(x.f).slice(0, 2)}</text>`;
  });
  g += html`<line class="g-meta" x1="5" x2="${W - 5}" y1="${y(7)}" y2="${y(7)}"/></svg>`;
  const prom = noches.reduce((a, x) => a + x.sueno, 0) / noches.length, cortas = noches.filter(x => x.sueno < 7).length;
  return html`<div class="card chart noches"><div class="row between"><div class="t1">Tus últimas ${noches.length} noches</div><span class="pill num">Prom. ${horasTxt(prom)}</span></div>${crudo(g)}` +
    html`<div class="leyenda"><span><i class="e1"></i>Profundo</span><span><i class="e2"></i>Ligero</span><span><i class="e3"></i>REM</span><span><i class="e4"></i>Despierto</span></div>` +
    html`<div class="g-res"><span><i class="g-i-meta"></i>Meta 7 h</span><span>${cortas ? cortas + ' de ' + noches.length + ' noches con menos de 7 h' : 'Todas las noches llegaste a 7 h ✓'}</span></div></div>`;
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

/* ----- v11.5 Complemento (no oficial, repo privado garmin-complemento → Garmin.gs 1.3): Readiness y carga, «Tu forma»
   y el detalle de cada actividad. Si el complemento no está, nada de esto aparece. ----- */
const compFilas = () => (GARMIN && GARMIN.complemento) || [];
// El renglón de ese día; o, para datos lentos, el último que haya hasta ese día
function compDia(k) { return compFilas().find(x => x.f === k) || null; }
function compHasta(campo, k) {
  const l = compFilas().filter(x => x.f <= k && x[campo] !== undefined && x[campo] !== '');
  return l.length ? l[l.length - 1] : null;
}
function garminComp(campo, n) {
  return compFilas().slice(-n).filter(x => typeof x[campo] === 'number').map(x => ({ d: ddmm(x.f), k: x.f, v: x[campo] }));
}
function tarjetaComplemento(k) {
  const ec = GARMIN && GARMIN.estadoComplemento;
  if (!ec) return '';
  const d = compDia(k) || {}, lento = c => compHasta(c, k), cuando = x => x && x.f !== k ? html`<span class="vs">${ddmm(x.f)}</span>` : '';
  const rd = typeof d.ready === 'number' ? d : null, cg = typeof d.aguda === 'number' ? d : null;
  const lt = lento('ltFc') || lento('ltRitmo'), pr = lento('p5'), ca = lento('calor'), ed = lento('edadFisica'), ec2 = lento('economia'), en = lento('endurance'), hi = lento('hill');
  const filas = [
    rd && filaReloj('Training Readiness', Math.round(rd.ready) + (rd.readyNivel ? ' · ' + rd.readyNivel : ''), ''),
    rd && typeof rd.recup === 'number' && filaReloj('Recuperación que pide', rd.recup ? horasTxt(rd.recup) : 'Listo', ''),
    d.estado && filaReloj('Training Status', d.estado, ''),
    cg && filaReloj('Carga aguda / crónica', Math.round(cg.aguda) + ' / ' + (typeof cg.cronica === 'number' ? Math.round(cg.cronica) : '—'),
      cg.cargaEstado || typeof cg.ratio === 'number' ? html`<span class="vs${cg.cargaEstado === 'Óptima' ? ' bien' : /Alta|Muy/.test(cg.cargaEstado || '') ? ' mal' : ''}">${[cg.cargaEstado, typeof cg.ratio === 'number' ? 'ratio ' + cg.ratio : ''].filter(Boolean).join(' · ')}</span>` : ''),
    typeof d.siestaMin === 'number' && d.siestaMin > 0 && filaReloj('Siestas', d.siestaMin + ' min', ''),
    ca && filaReloj('Aclimatación al calor', Math.round(ca.calor) + ' %', cuando(ca)),
    lt && filaReloj('Umbral de lactato', [typeof lt.ltFc === 'number' ? 'FC ' + Math.round(lt.ltFc) : '', lt.ltRitmo ? lt.ltRitmo + '/km' : ''].filter(Boolean).join(' · '), cuando(lt)),
    pr && filaReloj('Predicciones', '5K ' + pr.p5 + (pr.p10 ? ' · 10K ' + pr.p10 : '') + (pr.p21 ? ' · 21K ' + pr.p21 : ''), cuando(pr)),
    (en || hi) && filaReloj('Endurance / Hill Score', (en ? Math.round(en.endurance) : '—') + ' / ' + (hi ? Math.round(hi.hill) : '—'), ''),
    ed && filaReloj('Edad física', String(ed.edadFisica), cuando(ed)),
    ec2 && filaReloj('Economía de carrera', String(ec2.economia), cuando(ec2))];
  const rdy = garminComp('ready', 30);
  let h = html`<div class="card rsec"><div class="row between"><div class="t1">Readiness y carga</div><span class="pill">No oficial</span></div>`;
  if (!ec.ok) h += html`<div class="tip baja" style="margin:6px 0">${ec.detalle}</div>`;
  const f = filas.filter(Boolean);
  h += f.length ? f.map(crudo).join('') : html`<div class="muted" style="margin-top:4px">Sin datos del complemento para este día.</div>`;
  if (rdy.length >= 2) h += html`<div style="margin-top:8px">${linea(rdy, false, 'var(--acc)')}</div><div class="muted" style="font-size:12px">Training Readiness, últimos 30 días</div>`;
  if (ec.ultima) h += html`<div class="muted" style="font-size:12px;margin-top:4px">Complemento: ${ddmm(String(ec.ultima).slice(0, 10))} ${String(ec.ultima).slice(11, 16)}</div>`;
  return h + '</div>';
}
// «Tu forma»: lo de la pestaña Métricas de tu hoja que no sale arriba (récords, tenis, balance, 1RM…)
const ORDEN_FORMA = ['Récords personales', 'Running tolerance', 'Balance de carga (4 semanas)', '1RM estimado', 'Zonas de FC', 'Totales de por vida'];
const YA_ARRIBA = ['Aclimatación al calor', 'Umbral de lactato', 'Edad física', 'Economía de carrera'];
function tarjetaForma() {
  const met = ((GARMIN && GARMIN.metricas) || []).filter(m => !YA_ARRIBA.includes(m.m));
  if (!met.length) return '';
  const pos = m => { const i = ORDEN_FORMA.indexOf(m.m); return i < 0 ? (m.m.indexOf('Tenis') === 0 ? 0.5 : 99) : i; };
  return html`<div class="card rsec"><div class="row between"><div class="t1">Tu forma</div><span class="pill">No oficial</span></div>` +
    met.slice().sort((a, b) => pos(a) - pos(b)).map(m => crudo(html`<div class="rf forma"><span>${m.m}</span><b class="num">${m.r}</b></div>`)).join('') +
    html`<div class="muted" style="font-size:12px;margin-top:4px">Se actualiza una vez al día.</div></div>`;
}
// Clima, minutos por zona de FC y splits de una actividad (pestaña Detalle actividades)
// v12.10: en Reloj cada zona lleva su color (--z1…--z4 en app.css); fuera de Reloj siguen en grises
const COLOR_ZONA = ['var(--line)', 'var(--z1, var(--gris2))', 'var(--z2, var(--gris))', 'var(--z3, color-mix(in srgb, var(--text) 70%, var(--card)))', 'var(--z4, var(--text))'];
function detalleActividad(id) {
  const d = ((GARMIN && GARMIN.detalles) || []).find(x => x.id === String(id));
  if (!d) return '';
  const z = (d.z || []).map(v => typeof v === 'number' ? v : 0), total = z.reduce((a, b) => a + b, 0);
  const clima = [typeof d.temp === 'number' ? Math.round(d.temp) + ' °C' : '', typeof d.sens === 'number' ? 'sensación ' + Math.round(d.sens) + ' °C' : '',
    typeof d.hum === 'number' ? d.hum + ' % humedad' : '', d.clima].filter(Boolean).join(' · ');
  let h = '<div class="garmin-det">';
  if (clima) h += html`<div class="muted" style="font-size:12px">${clima}</div>`;
  if (total > 0) h += html`<div class="garmin-zonas" title="Minutos en cada zona de FC">${z.map((v, i) => v ? crudo(html`<span style="flex:${v};background:${COLOR_ZONA[i]}"></span>`) : '')}</div>` +
    html`<div class="muted num" style="font-size:11px">${z.map((v, i) => 'Z' + (i + 1) + ' ' + Math.round(v) + "'").join(' · ')}</div>`;
  if (d.splits) h += html`<div class="muted num" style="font-size:11px;margin-top:2px">${d.splits}</div>`;
  return h + '</div>';
}
