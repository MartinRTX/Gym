/**
 * Garmin 2026 – Garmin.gs: baja tus datos del reloj con la Personal API OFICIAL de Garmin y los guarda en esta hoja.
 *
 * Va en el Apps Script de la hoja "Garmin 2026" (Extensiones › Apps Script), NO en el de Gym.
 * No lleva ninguna clave escrita: tu Personal API key y la clave de la app se guardan con el menú
 * Garmin › Configurar (quedan en las propiedades del script, nunca en el código).
 *
 * Qué hace:
 *  - Cambia tu key por un token (dura 24 h) y lo renueva solo.
 *  - Cada 4 horas trae los últimos 7 días (la primera vez, 90) de: resumen diario, sueño, HRV, Body Battery,
 *    estrés, pasos, VO2 max, peso y actividades. Solo LEE: no puede cambiar nada en tu cuenta de Garmin.
 *  - Escribe en las pestañas Diario y Actividades (un renglón por día y por actividad; si ya existe, lo actualiza).
 *  - Guarda en "Crudo" lo último que contestó Garmin por servicio, para revisar si algún dato no llega.
 *  - Contesta a la app Gym (doPost, con la clave) con lo de los últimos 90 días.
 *
 * Endpoints: los del cliente oficial de Garmin (github.com/garmin/connect-personal-api-python).
 *
 * Complemento (opcional, desde 1.2): tu repo privado "garmin-complemento" (GitHub Actions + librería de la comunidad)
 * manda aquí, con la misma clave, lo que la API oficial no da: Training Readiness, Training Status, carga aguda/crónica,
 * predicciones de carrera, Endurance y Hill Score (pestaña "Complemento", un renglón por día); desde 1.3 también
 * calor, umbral de lactato, economía, edad física y siestas (en "Complemento"), récords, tenis, balance de 4 semanas,
 * running tolerance, 1RM, totales y zonas de FC (pestaña "Métricas", con lo que mandó Garmin para que Claude lo lea),
 * y de cada actividad: zonas de FC, clima y splits por km (pestaña "Detalle actividades").
 */
const GARMIN_SCRIPT_VERSION = '1.4';
const GARMIN_BASE = 'https://personal.connectapi.garmin.com';
const GARMIN_TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const DIAS_INICIALES = 90;     // la primera vez
const DIAS_NORMALES = 7;       // cada vez (por si el reloj sincroniza tarde)
const TRAMO = 28;              // días por llamada en los servicios por rango
const CADA_HORAS = 4;

/* ---------- Columnas de la pestaña Diario (k = nombre corto que recibe la app) ----------
   s: servicios donde buscar el dato, en orden; c: nombres posibles del dato en la respuesta de Garmin
   (con punto = ruta, p. ej. sleepScores.overall.value); f: conversión; pares: dos datos que se suman (el 2.º vale doble).
   El resumen diario (v2) trae todo anidado: heartRate.restingValue, bodyBattery.maxValue, calories.burnedActive…
   Columnas nuevas, siempre AL FINAL: la hoja se lee por posición. */
const H = v => v === null ? null : Math.round(v / 360) / 10;            // segundos → horas con 1 decimal
const COLUMNAS = [
  { k: 'f', t: 'Fecha' },
  { k: 'pasos', t: 'Pasos', s: ['pasos', 'resumen'], c: ['totalSteps', 'movement.steps.value'] },
  { k: 'fcr', t: 'FC reposo', s: ['resumen', 'hrv'], c: ['heartRate.restingValue', 'restingHeartRate', 'restingHeartRateValue'] },
  { k: 'fcm', t: 'FC máx', s: ['resumen'], c: ['heartRate.maxValue', 'maxHeartRate'] },
  { k: 'estres', t: 'Estrés promedio', s: ['resumen', 'estres'], c: ['stress.avgLevel', 'averageStressLevel', 'overallStressLevel', 'avgStressLevel'] },
  { k: 'bbmax', t: 'Body Battery máx', s: ['resumen', 'bb'], c: ['bodyBattery.maxValue', 'bodyBatteryHighestValue', 'bodyBatteryMax', 'highest'] },
  { k: 'bbmin', t: 'Body Battery mín', s: ['resumen', 'bb'], c: ['bodyBattery.minValue', 'bodyBatteryLowestValue', 'bodyBatteryMin', 'lowest'] },
  { k: 'bbc', t: 'Body Battery cargado', s: ['resumen', 'bb'], c: ['bodyBattery.chargedValue', 'bodyBatteryChargedValue', 'charged'] },
  { k: 'bbg', t: 'Body Battery gastado', s: ['resumen', 'bb'], c: ['bodyBattery.drainedValue', 'bodyBatteryDrainedValue', 'drained'] },
  { k: 'sueno', t: 'Sueño (h)', s: ['sueno', 'resumen'], c: ['sleepTimeSeconds', 'sleepingSeconds'], f: H },
  { k: 'prof', t: 'Sueño profundo (h)', s: ['sueno'], c: ['deepSleepSeconds'], f: H },
  { k: 'lig', t: 'Sueño ligero (h)', s: ['sueno'], c: ['lightSleepSeconds'], f: H },
  { k: 'rem', t: 'Sueño REM (h)', s: ['sueno'], c: ['remSleepSeconds'], f: H },
  { k: 'desp', t: 'Despierto (h)', s: ['sueno'], c: ['awakeSleepSeconds'], f: H },
  { k: 'psueno', t: 'Puntaje de sueño', s: ['sueno'], c: ['sleepScores.overall.value', 'overallSleepScore.value', 'overallSleepScore', 'sleepScore'] },
  { k: 'hrv', t: 'HRV noche (ms)', s: ['hrv'], c: ['lastNightAvg', 'hrvLastNightAverage'] },
  { k: 'hrvs', t: 'HRV semana (ms)', s: ['hrv'], c: ['weeklyAvg', 'hrvWeeklyAverage'] },
  { k: 'hrve', t: 'Estado HRV', s: ['hrv'], c: ['status', 'hrvStatus'], texto: true },
  { k: 'vo2', t: 'VO2 max', s: ['vo2'], c: ['vo2MaxPreciseValue', 'vo2MaxValue'] },
  { k: 'peso', t: 'Peso (kg)', s: ['peso'], c: ['weight'], f: v => v === null ? null : Math.round((v > 1000 ? v / 1000 : v) * 10) / 10 },
  { k: 'kcala', t: 'Kcal activas', s: ['resumen'], c: ['calories.burnedActive', 'activeKilocalories'] },
  { k: 'kcalt', t: 'Kcal totales', s: ['resumen'], c: ['calories.burnedTotal', 'totalKilocalories'] },
  { k: 'mint', t: 'Minutos intensos', s: ['resumen'], pares: [['intensityMinutes.moderate', 'intensityMinutes.vigorous'], ['moderateIntensityMinutes', 'vigorousIntensityMinutes']] },
  { k: 'pisos', t: 'Pisos', s: ['resumen'], c: ['movement.floorsAscended.value', 'floorsAscended'] },
  { k: 'act', t: 'Actualizado' },
  { k: 'resp', t: 'Respiración promedio (rpm)', s: ['resumen'], c: ['respiration.avgValue'] },
  { k: 'spo2', t: 'SpO2 promedio (%)', s: ['resumen'], c: ['pulseOx.avgValue'] }
];
const COL_ACT = ['ID', 'Fecha', 'Hora', 'Tipo', 'Nombre', 'Distancia (km)', 'Duración (min)', 'Ritmo (min/km)', 'FC promedio', 'FC máx',
  'Kcal', 'Efecto aeróbico', 'Efecto anaeróbico', 'Carga', 'Desnivel (m)', 'Cadencia (ppm)'];

/* ---------- Servicios de la Personal API (rangos inclusivos de fechas AAAA-MM-DD) ---------- */
const SERVICIOS = {
  resumen: (a, b) => ['/usersummary-service/v2/dailysummaries', { startDate: a, endDate: b }],
  sueno: (a, b) => ['/sleep-service/sleep/dailySleepSummariesByDate', { startDate: a, endDate: b }],
  hrv: (a, b) => ['/hrv-service/hrv/daily/' + a + '/' + b],
  bb: (a, b) => ['/wellness-service/wellness/bodyBattery/reports/daily', { startDate: a, endDate: b }],
  estres: (a, b) => ['/usersummary-service/stats/stress/daily/' + a + '/' + b],
  pasos: (a, b) => ['/usersummary-service/stats/steps/daily/' + a + '/' + b],
  vo2: (a, b) => ['/metrics-service/metrics/maxmet/daily/' + a + '/' + b],
  peso: (a, b) => ['/weight-service/weight/range/' + a + '/' + b, { includeAll: 'true' }]
};

/* ===================== Menú de la hoja ===================== */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Garmin')
    .addItem('1. Configurar (pegar key y clave)', 'configurar')
    .addItem('2. Activar sincronización automática', 'activarAutomatico')
    .addSeparator()
    .addItem('Sincronizar ahora', 'sincronizarAhora')
    .addItem('Probar conexión', 'probarConexion')
    .addToUi();
}
function configurar() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  const r1 = ui.prompt('Tu Personal API key de Garmin', 'Pégala aquí. Se guarda en las propiedades de este script (no en la hoja). ' +
    'Si ya la habías puesto y no quieres cambiarla, deja vacío.', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  const key = r1.getResponseText().trim();
  if (key) { props.setProperty('GARMIN_API_KEY', key); props.deleteProperty('GARMIN_TOKEN'); props.deleteProperty('GARMIN_TOKEN_EXP'); }
  const r2 = ui.prompt('Clave para la app Gym', 'Inventa una clave (mínimo 8 caracteres). La vas a escribir una vez en la app, en Ajustes › Reloj Garmin. ' +
    'Deja vacío para no cambiarla.', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() === ui.Button.OK && r2.getResponseText().trim()) {
    const c = r2.getResponseText().trim();
    if (c.length < 8) { ui.alert('La clave debe tener al menos 8 caracteres. Vuelve a Garmin › Configurar.'); return; }
    props.setProperty('CLAVE', c);
  }
  ui.alert('Listo. Ahora usa Garmin › Probar conexión.');
}
function probarConexion() {
  const ui = SpreadsheetApp.getUi();
  try { token_(true); ui.alert('✓ Garmin aceptó tu key. Sigue con Garmin › Activar sincronización automática.'); }
  catch (e) { ui.alert('No se pudo: ' + e.message); }
}
function activarAutomatico() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sincronizarAuto').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sincronizarAuto').timeBased().everyHours(CADA_HORAS).create();
  const r = sincronizar_();
  SpreadsheetApp.getUi().alert('Sincronización automática activada (cada ' + CADA_HORAS + ' horas).\n\n' + r.texto);
}
function sincronizarAhora() { SpreadsheetApp.getUi().alert(sincronizar_().texto); }
function sincronizarAuto() { sincronizar_(); }

/* ===================== Token ===================== */
function token_(forzar) {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('GARMIN_API_KEY');
  if (!key) throw new Error('Falta tu Personal API key: usa Garmin › Configurar.');
  const t = props.getProperty('GARMIN_TOKEN'), exp = Number(props.getProperty('GARMIN_TOKEN_EXP') || 0);
  if (!forzar && t && exp - Date.now() / 1000 > 3600) return t;
  const r = UrlFetchApp.fetch(GARMIN_BASE + GARMIN_TOKEN_PATH, { method: 'post', muteHttpExceptions: true,
    headers: { Accept: '*/*', Authorization: 'ApiKey ' + key } });
  const code = r.getResponseCode();
  if (code === 401 || code === 403) throw new Error('Garmin no aceptó tu key (' + code + '): pudo caducar o la borraste. Crea otra en Garmin Connect › Configuración › Personal API Key y pégala en Garmin › Configurar.');
  if (code === 429) throw new Error('Garmin pidió esperar (429). Se vuelve a intentar sola en la siguiente vuelta.');
  if (code < 200 || code >= 300) throw new Error('Garmin contestó ' + code + ' al pedir el token.');
  const nuevo = r.getContentText().trim();
  props.setProperty('GARMIN_TOKEN', nuevo);
  props.setProperty('GARMIN_TOKEN_EXP', String(expiraJwt_(nuevo)));
  return nuevo;
}
function expiraJwt_(jwt) {
  try {
    const p = jwt.split('.')[1];
    const json = Utilities.newBlob(Utilities.base64DecodeWebSafe(p + '==='.slice((p.length + 3) % 4))).getDataAsString();
    return Number(JSON.parse(json).exp) || 0;
  } catch (e) { return Date.now() / 1000 + 20 * 3600; }   // si no se entiende, se pide otro en 20 h
}

/* ===================== Llamadas ===================== */
function urlCon_(ruta, params) {
  const q = params ? Object.keys(params).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k])).join('&') : '';
  return GARMIN_BASE + ruta + (q ? '?' + q : '');
}
// GET con el token; si caducó (401), uno nuevo y otra vez. Devuelve { code, json }
function garminGet_(ruta, params) {
  let t = token_(false), r;
  for (let intento = 0; intento < 2; intento++) {
    r = UrlFetchApp.fetch(urlCon_(ruta, params), { muteHttpExceptions: true, headers: { Accept: 'application/json', Authorization: 'Bearer ' + t } });
    if (r.getResponseCode() !== 401) break;
    t = token_(true);
  }
  const code = r.getResponseCode(), txt = r.getContentText();
  let json = null;
  if (code >= 200 && code < 300 && txt) { try { json = JSON.parse(txt); } catch (e) { json = null; } }
  return { code: code, json: json, txt: txt };
}

/* ===================== Sincronizar ===================== */
function sincronizar_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, texto: 'Ya hay una sincronización corriendo.' };
  const tz = zona_(), estado = {}, crudo = {};
  try {
    const hoyK = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const existentes = leerDiario_();
    const dias = Object.keys(existentes).length < 2 ? DIAS_INICIALES : DIAS_NORMALES;
    const desde = sumarDias_(hoyK, -(dias - 1));
    const porServicio = {};
    Object.keys(SERVICIOS).forEach(s => {
      porServicio[s] = {};
      tramos_(desde, hoyK).forEach(tr => {
        const pr = SERVICIOS[s](tr[0], tr[1]), r = garminGet_(pr[0], pr[1]);
        estado[s] = r.code;
        if (r.code === 429) throw new Error('Garmin pidió esperar (429) en ' + s + '. Se intenta otra vez en la siguiente vuelta.');
        crudo[s] = [s, tr[0], tr[1], (r.txt || '').slice(0, 45000)];
        if (r.json !== null) {
          const m = porFecha_(r.json, tz);
          Object.keys(m).forEach(k => { porServicio[s][k] = (porServicio[s][k] || []).concat(m[k]); });
        }
      });
    });
    // Actividades
    const ra = garminGet_('/activitylist-service/activities/search/activities', { start: 0, limit: 100, startDate: desde, endDate: hoyK });
    estado.actividades = ra.code;
    crudo.actividades = ['actividades', desde, hoyK, (ra.txt || '').slice(0, 45000)];
    const nAct = ra.json !== null ? guardarActividades_(listaActividades_(ra.json), tz) : 0;

    const filas = armarDias_(porServicio, existentes, tz);
    escribirDiario_(filas);
    escribirCrudo_(crudo, tz);
    const malos = Object.keys(estado).filter(s => !(estado[s] >= 200 && estado[s] < 300));
    const texto = '✓ ' + Object.keys(filas).length + ' días en Diario y ' + nAct + ' actividades revisadas (desde ' + desde + ').' +
      (malos.length ? '\nNo contestaron bien: ' + malos.map(s => s + ' (' + estado[s] + ')').join(', ') : '');
    escribirEstado_(true, texto, estado, tz);
    return { ok: true, texto: texto };
  } catch (e) {
    escribirCrudo_(crudo, tz);
    escribirEstado_(false, e.message, estado, tz);
    return { ok: false, texto: 'No se pudo: ' + e.message };
  } finally { lock.releaseLock(); }
}
function tramos_(desde, hasta) {
  const out = [];
  let a = desde;
  while (a <= hasta) { const b = sumarDias_(a, TRAMO - 1); out.push([a, b < hasta ? b : hasta]); a = sumarDias_(a, TRAMO); }
  return out;
}

/* ===================== Entender las respuestas (funciones puras: se prueban fuera de Google) ===================== */
const CLAVES_FECHA = ['calendarDate', 'calendarDateLocal', 'summaryDate', 'sleepDate', 'date', 'startDate', 'statisticsStartDate'];
// Junta los objetos de la respuesta por día: { '2026-12-01': [obj, obj…] }
function porFecha_(json, tz) {
  const out = {};
  (function visitar(o) {
    if (Array.isArray(o)) { o.forEach(visitar); return; }
    if (!o || typeof o !== 'object') return;
    // Un objeto con fecha propia, o cuyos hijos directos con fecha son todos del mismo día ({ dailySleepDTO: {calendarDate…}, sleepScores… })
    const k = fechaDe_(o, tz) || fechaDeHijos_(o, tz);
    if (k) { (out[k] = out[k] || []).push(o); return; }
    Object.keys(o).forEach(x => visitar(o[x]));
  })(json);
  return out;
}
function fechaDe_(o, tz) {
  for (let i = 0; i < CLAVES_FECHA.length; i++) {
    const v = o[CLAVES_FECHA[i]];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    if (typeof v === 'number' && v > 1e12 && CLAVES_FECHA[i] === 'date') return Utilities.formatDate(new Date(v), tz, 'yyyy-MM-dd');
  }
  return null;
}
function fechaDeHijos_(o, tz) {
  const fechas = {};
  Object.keys(o).forEach(x => { const h = o[x]; if (h && typeof h === 'object' && !Array.isArray(h)) { const f = fechaDe_(h, tz); if (f) fechas[f] = true; } });
  const l = Object.keys(fechas);
  return l.length === 1 ? l[0] : null;
}
// Primer valor con ese nombre en cualquier nivel (o ruta con puntos)
function buscar_(o, nombre) {
  const partes = nombre.split('.');
  let base = hallar_(o, partes[0]);
  for (let i = 1; i < partes.length && base !== undefined; i++) base = base && typeof base === 'object' ? base[partes[i]] : undefined;
  return base;
}
function hallar_(o, k) {
  if (!o || typeof o !== 'object') return undefined;
  if (!Array.isArray(o) && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== null) return o[k];
  const hijos = Array.isArray(o) ? o : Object.keys(o).map(x => o[x]);
  for (let i = 0; i < hijos.length; i++) { const v = hallar_(hijos[i], k); if (v !== undefined) return v; }
  return undefined;
}
function valorColumna_(col, objsPorServicio) {
  for (let i = 0; i < col.s.length; i++) {
    const objs = objsPorServicio[col.s[i]] || [];
    if (!objs.length) continue;
    if (col.pares) {
      for (let j = 0; j < col.pares.length; j++) {
        const a = buscar_(objs, col.pares[j][0]), b = buscar_(objs, col.pares[j][1]);
        if (typeof a === 'number' || typeof b === 'number') return (typeof a === 'number' ? a : 0) + 2 * (typeof b === 'number' ? b : 0);
      }
      continue;
    }
    for (let j = 0; j < col.c.length; j++) {
      const v = buscar_(objs, col.c[j]);
      if (col.texto && typeof v === 'string' && v) return v;
      if (typeof v === 'number' && isFinite(v)) return col.f ? col.f(v) : Math.round(v * 10) / 10;
    }
  }
  return null;
}
// Une lo que ya había con lo nuevo: lo nuevo manda, pero un dato vacío no borra uno que ya estaba
function armarDias_(porServicio, existentes, tz) {
  const dias = Object.assign({}, existentes), ahora = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');
  const fechas = {};
  Object.keys(porServicio).forEach(s => Object.keys(porServicio[s]).forEach(k => { fechas[k] = true; }));
  Object.keys(fechas).forEach(k => {
    const objs = {};
    Object.keys(porServicio).forEach(s => { objs[s] = porServicio[s][k] || []; });
    const fila = Object.assign({}, dias[k] || {}, { f: k });
    let algo = false;
    COLUMNAS.forEach(col => {
      if (!col.s) return;
      const v = valorColumna_(col, objs);
      if (v !== null) { fila[col.k] = v; algo = true; }
    });
    if (algo) { fila.act = ahora; dias[k] = fila; }
  });
  return dias;
}
function listaActividades_(json) {
  if (Array.isArray(json)) return json.filter(a => a && a.activityId);
  let lista = [];
  (function visitar(o) {
    if (lista.length || !o || typeof o !== 'object') return;
    if (Array.isArray(o) && o.some(a => a && a.activityId)) { lista = o.filter(a => a && a.activityId); return; }
    (Array.isArray(o) ? o : Object.keys(o).map(k => o[k])).forEach(visitar);
  })(json);
  return lista;
}
function filaActividad_(a) {
  const n = v => typeof v === 'number' && isFinite(v) ? v : null, r1 = v => v === null ? '' : Math.round(v * 10) / 10;
  const ini = String(a.startTimeLocal || a.startTimeGMT || ''), km = n(a.distance) !== null ? a.distance / 1000 : null;
  const min = n(a.duration) !== null ? a.duration / 60 : (n(a.movingDuration) !== null ? a.movingDuration / 60 : null);
  const tipo = (a.activityType && (a.activityType.typeKey || a.activityType.key)) || a.activityTypeKey || '';
  let ritmo = '';
  if (km && km > 0.2 && min && /run|walk|hik|trail|treadmill/i.test(tipo)) {
    const p = min / km, m = Math.floor(p), s = Math.round((p - m) * 60);
    ritmo = m + ':' + String(s === 60 ? 59 : s).padStart(2, '0');
  }
  const cad = n(a.averageRunningCadenceInStepsPerMinute) !== null ? a.averageRunningCadenceInStepsPerMinute : n(a.averageCadence);
  return [String(a.activityId), ini.slice(0, 10), ini.slice(11, 16), tipo, a.activityName || '', km === null ? '' : Math.round(km * 100) / 100,
    r1(min), ritmo, r1(n(a.averageHR)), r1(n(a.maxHR)), r1(n(a.calories)), r1(n(a.aerobicTrainingEffect)), r1(n(a.anaerobicTrainingEffect)),
    r1(n(a.activityTrainingLoad)), r1(n(a.elevationGain)), r1(cad)];
}

/* ===================== Hoja ===================== */
function hoja_(nombre, encabezados) {
  const ss = SpreadsheetApp.getActive();
  let h = ss.getSheetByName(nombre);
  if (!h) h = ss.insertSheet(nombre);
  if (encabezados && h.getLastRow() === 0) h.getRange(1, 1, 1, encabezados.length).setValues([encabezados]).setFontWeight('bold');
  return h;
}
function zona_() { return SpreadsheetApp.getActive().getSpreadsheetTimeZone() || 'America/Hermosillo'; }
function sumarDias_(k, n) { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function textoFecha_(v, tz) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function leerDiario_() {
  const h = hoja_('Diario', COLUMNAS.map(c => c.t)), tz = zona_(), out = {};
  if (h.getLastRow() < 2) return out;
  h.getRange(2, 1, h.getLastRow() - 1, COLUMNAS.length).getValues().forEach(r => {
    const k = textoFecha_(r[0], tz);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
    const fila = {};
    COLUMNAS.forEach((c, i) => { fila[c.k] = r[i] === '' ? null : r[i]; });
    fila.f = k;
    if (fila.act instanceof Date) fila.act = Utilities.formatDate(fila.act, tz, 'yyyy-MM-dd HH:mm');
    out[k] = fila;
  });
  return out;
}
function escribirDiario_(dias) {
  const h = hoja_('Diario', COLUMNAS.map(c => c.t));
  const filas = Object.keys(dias).sort().map(k => COLUMNAS.map(c => dias[k][c.k] === null || dias[k][c.k] === undefined ? '' : dias[k][c.k]));
  h.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS.map(c => c.t)]).setFontWeight('bold');
  if (!filas.length) return;
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, COLUMNAS.length).clearContent();
  h.getRange(2, 1, filas.length, COLUMNAS.length).setValues(filas);
}
function guardarActividades_(lista, tz) {
  if (!lista.length) return 0;
  const h = hoja_('Actividades', COL_ACT), datos = {};
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, COL_ACT.length).getValues().forEach(r => {
    if (r[0] !== '') { r[1] = textoFecha_(r[1], tz); datos[String(r[0])] = r; }
  });
  lista.forEach(a => { datos[String(a.activityId)] = filaActividad_(a); });
  const filas = Object.keys(datos).map(k => datos[k]).sort((a, b) => (String(b[1]) + b[2]).localeCompare(String(a[1]) + a[2]));
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, COL_ACT.length).clearContent();
  h.getRange(2, 1, filas.length, COL_ACT.length).setNumberFormat('@').setValues(filas.map(f => f.map(String)));
  return lista.length;
}
function escribirCrudo_(crudo, tz) {
  const s = Object.keys(crudo);
  if (!s.length) return;
  const h = hoja_('Crudo', ['Servicio', 'Desde', 'Hasta', 'Respuesta de Garmin (recortada)', 'Cuándo']), ahora = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');
  const actual = {};
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, 5).getValues().forEach(r => { if (r[0]) actual[r[0]] = r; });
  s.forEach(k => { actual[k] = crudo[k].concat([ahora]); });
  const filas = Object.keys(actual).sort().map(k => actual[k]);
  h.getRange(2, 1, filas.length, 5).setNumberFormat('@').setValues(filas.map(f => f.map(String)));
}
function escribirEstado_(ok, detalle, estado, tz) {
  const h = hoja_('Estado', ['Dato', 'Valor']);
  h.getRange(1, 1, 6, 2).setValues([
    ['Dato', 'Valor'],
    ['Última sincronización', Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm')],
    ['Resultado', ok ? 'Bien' : 'Error'],
    ['Detalle', detalle],
    ['Respuestas de Garmin', Object.keys(estado).map(s => s + ' ' + estado[s]).join(' · ')],
    ['Versión del script', GARMIN_SCRIPT_VERSION]
  ]);
}

/* ===================== API para la app Gym ===================== */
// La app manda por POST (texto) { k: clave, action: 'resumen' | 'sincronizar' }
function doPost(e) {
  let pedido = {};
  try { pedido = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return salida_({ ok: false, error: 'Pedido inválido' }); }
  const cache = CacheService.getScriptCache(), fallos = Number(cache.get('fallos') || 0);
  if (fallos >= 10) return salida_({ ok: false, error: 'Demasiadas claves equivocadas: espera 15 minutos.' });
  const clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
  if (!clave) return salida_({ ok: false, error: 'Falta poner la clave en la hoja (Garmin › Configurar).' });
  if (String(pedido.k || '') !== clave) { cache.put('fallos', String(fallos + 1), 900); return salida_({ ok: false, error: 'Clave incorrecta' }); }
  try {
    if (pedido.action === 'complemento') return salida_({ ok: true, result: complemento_(pedido) });
    if (pedido.action === 'sincronizar') sincronizar_();
    else if (pedido.action !== 'resumen') return salida_({ ok: false, error: 'Acción desconocida' });
    return salida_({ ok: true, result: resumen_() });
  } catch (x) { return salida_({ ok: false, error: x.message }); }
}
function doGet() { return salida_({ ok: true, result: { garmin: GARMIN_SCRIPT_VERSION, nota: 'Usa la app Gym para ver tus datos.' } }); }
function salida_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function resumen_() {
  const tz = zona_(), dias = leerDiario_(), claves = Object.keys(dias).sort().slice(-90);
  const ha = hoja_('Actividades', COL_ACT), act = [];
  if (ha.getLastRow() > 1) ha.getRange(2, 1, Math.min(ha.getLastRow() - 1, 60), COL_ACT.length).getValues().forEach(r => {
    if (r[0] === '') return;
    const num = v => v === '' || v === null ? null : Number(v);
    act.push({ id: String(r[0]), f: textoFecha_(r[1], tz), h: String(r[2]), tipo: String(r[3]), nom: String(r[4]), km: num(r[5]), min: num(r[6]),
      ritmo: String(r[7] || ''), fc: num(r[8]), fcm: num(r[9]), kcal: num(r[10]), aer: num(r[11]), ana: num(r[12]), carga: num(r[13]) });
  });
  const he = hoja_('Estado', ['Dato', 'Valor']), est = {}, comp = leerComplemento_();
  if (he.getLastRow() > 1) he.getRange(2, 1, he.getLastRow() - 1, 2).getValues().forEach(r => { est[r[0]] = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd HH:mm') : r[1]; });
  return { version: GARMIN_SCRIPT_VERSION, hoy: Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'),
    dias: claves.map(k => { const d = dias[k], o = {}; COLUMNAS.forEach(c => { if (d[c.k] !== null && d[c.k] !== undefined && d[c.k] !== '') o[c.k] = d[c.k]; }); return o; }),
    actividades: act, estado: { ultima: est['Última sincronización'] || '', ok: est['Resultado'] === 'Bien', detalle: est['Detalle'] || '' },
    complemento: Object.keys(comp).sort().slice(-90).map(k => comp[k]),
    metricas: leerTabla_('Métricas', MET_COLS).map(r => ({ m: String(r[0]), f: textoFecha_(r[1], tz), r: String(r[2]) })),
    detalles: leerTabla_('Detalle actividades', DET_COLS).slice(0, 40).map(r => {
      const n = v => v === '' || v === null ? null : Number(v);
      return { id: String(r[0]), temp: n(r[4]), sens: n(r[5]), hum: n(r[6]), clima: String(r[7] || ''), z: [n(r[8]), n(r[9]), n(r[10]), n(r[11]), n(r[12])], splits: String(r[13] || '') };
    }),
    estadoComplemento: est['Complemento: última'] ? { ultima: est['Complemento: última'], ok: est['Complemento: resultado'] === 'Bien', detalle: est['Complemento: detalle'] || '' } : null };
}

/* ===================== Complemento (lo que la API oficial no da) ===================== */
const COMP_COLS = [
  { k: 'f', t: 'Fecha' }, { k: 'ready', t: 'Training Readiness' }, { k: 'readyNivel', t: 'Nivel de Readiness' }, { k: 'recup', t: 'Recuperación (h)' },
  { k: 'estado', t: 'Training Status' }, { k: 'aguda', t: 'Carga aguda' }, { k: 'cronica', t: 'Carga crónica' }, { k: 'ratio', t: 'Ratio aguda/crónica' },
  { k: 'cargaEstado', t: 'Estado de la carga' }, { k: 'endurance', t: 'Endurance Score' }, { k: 'hill', t: 'Hill Score' },
  { k: 'p5', t: 'Predicción 5K' }, { k: 'p10', t: 'Predicción 10K' }, { k: 'p21', t: 'Predicción medio maratón' }, { k: 'p42', t: 'Predicción maratón' },
  { k: 'calor', t: 'Aclimatación al calor (%)' }, { k: 'ltFc', t: 'FC de umbral' }, { k: 'ltRitmo', t: 'Ritmo de umbral (min/km)' },
  { k: 'economia', t: 'Economía de carrera' }, { k: 'edadFisica', t: 'Edad física' }, { k: 'siestaMin', t: 'Siestas (min)' },
  { k: 'act', t: 'Actualizado' }
];
const COMP_TEXTO = ['p5', 'p10', 'p21', 'p42', 'ltRitmo'];   // "25:30" se volvería hora si no van como texto
const MET_COLS = ['Métrica', 'Fecha', 'Resumen', 'Lo que mandó Garmin'];
const DET_COLS = ['ID', 'Fecha', 'Tipo', 'Nombre', 'Temperatura (°C)', 'Sensación (°C)', 'Humedad (%)', 'Clima', 'Z1 (min)', 'Z2 (min)', 'Z3 (min)', 'Z4 (min)', 'Z5 (min)', 'Splits por km', 'Lo que mandó Garmin'];
const ESTADOS_ENTRENO = { PRODUCTIVE: 'Productivo', MAINTAINING: 'Mantenimiento', RECOVERY: 'Recuperación', UNPRODUCTIVE: 'Improductivo',
  DETRAINING: 'Pérdida de forma', OVERREACHING: 'Sobreesfuerzo', PEAKING: 'En pico', STRAINED: 'Exigido', NO_STATUS: 'Sin estado', PAUSED: 'En pausa' };
const NIVELES = { PRIME: 'Óptimo', HIGH: 'Alto', MODERATE: 'Moderado', LOW: 'Bajo', POOR: 'Muy bajo' };
const CARGA = { OPTIMAL: 'Óptima', VERY_HIGH: 'Muy alta', HIGH: 'Alta', LOW: 'Baja', VERY_LOW: 'Muy baja' };
const textoEs_ = (v, mapa) => { if (typeof v !== 'string' || !v) return null; const k = Object.keys(mapa).find(x => v.toUpperCase().indexOf(x) === 0); return k ? mapa[k] : v; };
function tiempoCarrera_(seg) {
  if (typeof seg !== 'number' || !(seg > 0)) return null;
  const t = Math.round(seg), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60, p = n => String(n).padStart(2, '0');
  return (h ? h + ':' + p(m) : m) + ':' + p(s);
}
// De varias lecturas de Readiness del mismo día: la de al despertar; si no hay, la última
function readinessDelDia_(lista) {
  const manana = lista.filter(x => x && x.inputContext === 'AFTER_WAKEUP_RESET');
  const orden = (manana.length ? manana : lista).slice().sort((a, b) => String(a.timestampLocal || a.timestamp || '').localeCompare(String(b.timestampLocal || b.timestamp || '')));
  return orden[orden.length - 1];
}
function leerComplemento_() {
  const h = hoja_('Complemento', COMP_COLS.map(c => c.t)), tz = zona_(), out = {};
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, COMP_COLS.length).getValues().forEach(r => {
    const k = textoFecha_(r[0], tz);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
    const o = {};
    COMP_COLS.forEach((c, i) => { const v = r[i] instanceof Date ? Utilities.formatDate(r[i], tz, 'yyyy-MM-dd HH:mm') : r[i]; if (v !== '' && v !== null && v !== 'NONE') o[c.k] = v; });
    o.f = k;
    if (typeof o.ready !== 'number') { delete o.recup; delete o.readyNivel; }
    const ratio = ratioCarga_(o.aguda, o.cronica);
    if (ratio !== null) o.ratio = ratio; else delete o.ratio;
    out[k] = o;
  });
  return out;
}
// Lo arma con funciones puras para poder probarlo fuera de Google
function armarComplemento_(datos, desde, hasta, tz) {
  const filas = {}, fila = k => (filas[k] = filas[k] || { f: k });
  const num = v => typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : null;
  const poner = (k, campo, v) => { if (v !== null && v !== undefined && v !== '') fila(k)[campo] = v; };
  const rd = porFecha_(datos.readiness || [], tz);
  Object.keys(rd).forEach(k => {
    if (k < desde || k > hasta) return;
    const r = readinessDelDia_(rd[k]);
    if (!r) return;
    const score = num(buscar_(r, 'score'));
    if (score === null) return;   // días en que Garmin aún no calculaba Readiness (level "NONE")
    poner(k, 'ready', score);
    poner(k, 'readyNivel', textoEs_(sinNone_(buscar_(r, 'level')), NIVELES));
    const rec = buscar_(r, 'recoveryTime');
    poner(k, 'recup', typeof rec === 'number' ? Math.round(rec / 6) / 10 : null);   // Garmin lo da en minutos
  });
  Object.keys(datos.estado || {}).forEach(k => {
    const e = datos.estado[k];
    if (!e) return;
    poner(k, 'estado', textoEs_(buscar_(e, 'trainingStatusFeedbackPhrase'), ESTADOS_ENTRENO));
    poner(k, 'aguda', num(buscar_(e, 'dailyTrainingLoadAcute')));
    poner(k, 'cronica', num(buscar_(e, 'dailyTrainingLoadChronic')));
    poner(k, 'ratio', ratioCarga_(filas[k] && filas[k].aguda, filas[k] && filas[k].cronica));
    poner(k, 'cargaEstado', textoEs_(sinNone_(buscar_(e, 'acwrStatus')), CARGA));
  });
  const pr = Array.isArray(datos.predicciones) ? datos.predicciones[datos.predicciones.length - 1] : datos.predicciones;
  if (pr) [['p5', 'time5K'], ['p10', 'time10K'], ['p21', 'timeHalfMarathon'], ['p42', 'timeMarathon']].forEach(x => poner(hasta, x[0], tiempoCarrera_(buscar_(pr, x[1]))));
  if (datos.endurance) poner(hasta, 'endurance', num(buscar_(datos.endurance, 'overallScore')));
  if (datos.hill) poner(hasta, 'hill', num(buscar_(datos.hill, 'overallScore')));
  if (datos.calor) poner(hasta, 'calor', num(primero_(datos.calor, ['heatAcclimationPercentage', 'heatAcclimationPercent', 'currentHeatAcclimationPercentage', 'heatAcclimation'])));
  if (datos.lactato) {
    poner(hasta, 'ltFc', num(primero_(datos.lactato, ['heartRate', 'lactateThresholdHeartRate', 'lactateThresholdHeartRateUsed'])));
    poner(hasta, 'ltRitmo', ritmoDeVelocidad_(primero_(datos.lactato, ['speed', 'lactateThresholdSpeed'])));
  }
  if (datos.economia) poner(hasta, 'economia', num(primero_(datos.economia, ['runningEconomy', 'runningEconomyScore', 'economyScore', 'overallScore', 'score'])));
  if (datos.edad) poner(hasta, 'edadFisica', num(primero_(datos.edad, ['fitnessAge'])));
  Object.keys(datos.siestas || {}).forEach(k => {
    const l = datos.siestas[k];
    if (!Array.isArray(l)) return;
    let seg = 0;
    l.forEach(n => { const v = primero_(n, ['napTimeSec', 'napDurationInSeconds', 'durationInSeconds', 'napTimeSeconds']); if (typeof v === 'number') seg += v; });
    poner(k, 'siestaMin', l.length ? Math.round(seg / 60) : null);
  });
  return filas;
}
const sinNone_ = v => v === 'NONE' || v === 'NO_STATUS_AVAILABLE' ? null : v;
// Carga aguda ÷ crónica (lo que Garmin llama ACWR); 0.8–1.3 suele ser lo sano
function ratioCarga_(a, c) { return typeof a === 'number' && typeof c === 'number' && c > 0 ? Math.round(a / c * 100) / 100 : null; }
// Primer número (o texto) con alguno de esos nombres, en cualquier nivel
function primero_(o, nombres) {
  for (let i = 0; i < nombres.length; i++) { const v = buscar_(o, nombres[i]); if (typeof v === 'number' && isFinite(v)) return v; if (typeof v === 'string' && v) return v; }
  return null;
}
// Velocidad de umbral → "m:ss" por km. Garmin a veces la da en m/s y a veces dividida entre 10 (0.34 = 3.4 m/s)
function ritmoDeVelocidad_(v) {
  if (typeof v !== 'number' || !(v > 0)) return null;
  const ms = v < 1 ? v * 10 : v;
  if (ms < 1.5 || ms > 7) return null;
  const seg = Math.round(1000 / ms);
  return Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
}
const kmTxt_ = m => typeof m === 'number' ? (Math.round(m / 100) / 10).toLocaleString('es-MX') : '—';
const FRASES_BALANCE = { BALANCED: 'Equilibrado', AEROBIC_HIGH_SHORTAGE: 'Te falta aeróbico alto', AEROBIC_LOW_SHORTAGE: 'Te falta aeróbico bajo',
  ANAEROBIC_SHORTAGE: 'Te falta anaeróbico', AEROBIC_HIGH_FOCUS: 'Enfocado en aeróbico alto', AEROBIC_LOW_FOCUS: 'Enfocado en aeróbico bajo', ANAEROBIC_FOCUS: 'Enfocado en anaeróbico' };
// Lo que vale la pena de un objeto que todavía no conocemos bien: hasta 5 datos "nombre: valor" (sin ids ni fechas)
function resumenGenerico_(o) {
  const x = Array.isArray(o) ? o[o.length - 1] : o;
  if (!x || typeof x !== 'object') return '';
  const out = [];
  (function visitar(y, pre) {
    Object.keys(y).forEach(k => {
      if (out.length >= 5 || /id$|Id$|pk$|PK$|date|Date|time|Time|version|uuid/i.test(k)) return;
      const v = y[k];
      if (typeof v === 'number' || (typeof v === 'string' && v.length < 40)) out.push(k + ': ' + (typeof v === 'number' ? Math.round(v * 100) / 100 : v));
      else if (v && typeof v === 'object' && !Array.isArray(v)) visitar(v, k);
    });
  })(x, '');
  return out.join(' · ');
}
// Pestaña Métricas: un renglón por métrica, lo último que llegó
function armarMetricas_(datos, hasta) {
  const m = {}, poner = (nombre, resumen, crudo) => { if (crudo === undefined || crudo === null) return; m[nombre] = { m: nombre, f: hasta, r: resumen || resumenGenerico_(crudo) || 'Sin datos', j: crudo }; };
  const num = v => typeof v === 'number' && isFinite(v) ? v : null;
  if (Array.isArray(datos.records)) {
    const nombres = { 3: '5K', 4: '10K', 5: '21K', 6: '42K', 1: '1 km', 7: 'Más larga' }, partes = [];
    [1, 3, 4, 5, 6, 7].forEach(t => {
      const r = datos.records.find(x => x && x.typeId === t && /run/i.test(String(x.activityType || 'running')));
      if (!r || num(r.value) === null) return;
      const fecha = String(r.prStartTimeGmtFormatted || r.actStartDateTimeInGMTFormatted || '').slice(0, 10);
      partes.push(nombres[t] + ' ' + (t === 7 ? kmTxt_(r.value) + ' km' : tiempoCarrera_(r.value)) + (fecha ? ' (' + fecha.slice(8, 10) + '/' + fecha.slice(5, 7) + '/' + fecha.slice(2, 4) + ')' : ''));
    });
    poner('Récords personales', partes.join(' · ') || 'Aún sin récords de carrera', datos.records);
  }
  (datos.tenis || []).forEach(t => {
    const g = t.gear || {}, st = t.stats || {};
    const nombre = g.customMakeModel || g.displayName || [g.gearMakeName, g.gearModelName].filter(Boolean).join(' ') || 'Tenis';
    const km = num(primero_(st, ['totalDistance'])), max = num(g.maximumMeters), act = num(primero_(st, ['totalActivities']));
    poner('Tenis: ' + nombre, (km !== null ? kmTxt_(km) + ' km' : '—') + (max ? ' de ' + kmTxt_(max) : '') + (act !== null ? ' · ' + act + ' actividades' : ''), t);
  });
  if (datos.balance) {
    const lb = k => num(primero_(datos.balance, [k])), fr = primero_(datos.balance, ['trainingBalanceFeedbackPhrase']);
    const partes = [['Aeróbico bajo', 'monthlyLoadAerobicLow'], ['Aeróbico alto', 'monthlyLoadAerobicHigh'], ['Anaeróbico', 'monthlyLoadAnaerobic']]
      .filter(x => lb(x[1]) !== null).map(x => {
        const mi = lb(x[1] + 'TargetMin'), ma = lb(x[1] + 'TargetMax');
        return x[0] + ' ' + Math.round(lb(x[1])) + (mi !== null && ma !== null ? ' (meta ' + Math.round(mi) + '–' + Math.round(ma) + ')' : '');
      });
    if (typeof fr === 'string') partes.push(FRASES_BALANCE[fr.replace(/_\d+$/, '')] || fr.replace(/_/g, ' ').toLowerCase());
    poner('Balance de carga (4 semanas)', partes.join(' · '), datos.balance);
  }
  const vacio = x => x === null || x === undefined || (Array.isArray(x) && !x.length) || (typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).length);
  if (datos.tolerancia !== undefined && datos.tolerancia !== null) poner('Running tolerance', vacio(datos.tolerancia) ? 'Garmin aún no la calcula (necesita más semanas de carreras)' : '', datos.tolerancia);
  if (datos.endurance && num(primero_(datos.endurance, ['overallScore'])) === null) poner('Endurance Score', 'Garmin aún no lo calcula', datos.endurance);
  if (datos.hill && num(primero_(datos.hill, ['overallScore'])) === null) poner('Hill Score', 'Garmin aún no lo calcula', datos.hill);
  if (datos.rm !== undefined && datos.rm !== null) {
    const lista = Array.isArray(datos.rm) ? datos.rm : [datos.rm], partes = [];
    lista.forEach(x => {
      const n = primero_(x, ['exerciseName', 'exerciseType', 'exerciseCategory', 'category']), v = num(primero_(x, ['oneRepMax', 'estimatedOneRepMax', 'oneRepMaxValue']));
      if (n && v !== null) partes.push(String(n).replace(/_/g, ' ').toLowerCase() + ' ' + Math.round(v > 1000 ? v / 1000 : v) + ' kg');
    });
    poner('1RM estimado', partes.join(' · ') || (lista.length && Object.keys(lista[0] || {}).length ? '' : 'Sin datos: el reloj lo estima cuando registras fuerza en él'), datos.rm);
  }
  if (datos.economia !== undefined && datos.economia !== null) {
    const v = primero_(datos.economia, ['runningEconomy', 'runningEconomyScore', 'economyScore', 'overallScore', 'score']);
    poner('Economía de carrera', typeof v === 'number' ? String(Math.round(v * 10) / 10) : Object.keys(datos.economia).length ? '' : 'Garmin no mandó datos (tu reloj o sensor no la mide)', datos.economia);
  }
  if (datos.calor) { const v = num(primero_(datos.calor, ['heatAcclimationPercentage', 'heatAcclimationPercent', 'currentHeatAcclimationPercentage', 'heatAcclimation'])); poner('Aclimatación al calor', v !== null ? Math.round(v) + ' %' : '', datos.calor); }
  if (datos.lactato) {
    const fc = num(primero_(datos.lactato, ['heartRate', 'lactateThresholdHeartRate'])), rt = ritmoDeVelocidad_(primero_(datos.lactato, ['speed', 'lactateThresholdSpeed']));
    poner('Umbral de lactato', [fc !== null ? 'FC ' + Math.round(fc) : '', rt ? rt + '/km' : ''].filter(Boolean).join(' · '), datos.lactato);
  }
  if (datos.edad) {
    const e = num(primero_(datos.edad, ['fitnessAge'])), r = num(primero_(datos.edad, ['chronologicalAge'])), a = num(primero_(datos.edad, ['achievableFitnessAge']));
    poner('Edad física', e !== null ? (Math.round(e * 10) / 10) + (r !== null ? ' (edad real ' + Math.round(r) + ')' : '') + (a !== null ? ' · alcanzable ' + (Math.round(a * 10) / 10) : '') : '', datos.edad);
  }
  if (datos.totales) {
    const d = num(primero_(datos.totales, ['totalDistance'])), p = num(primero_(datos.totales, ['totalSteps'])), dias = num(primero_(datos.totales, ['totalActiveDays']));
    poner('Totales de por vida', [d !== null ? kmTxt_(d) + ' km' : '', p !== null ? Math.round(p).toLocaleString('es-MX') + ' pasos' : '', dias !== null ? dias + ' días activos' : ''].filter(Boolean).join(' · '), datos.totales);
  }
  if (Array.isArray(datos.zonasFc) && datos.zonasFc.length) {
    const z = datos.zonasFc.find(x => x && /DEFAULT|RUNNING/i.test(String(x.sport || ''))) || datos.zonasFc[0];
    const pisos = [1, 2, 3, 4, 5].map(i => num(z['zone' + i + 'Floor'])), max = num(primero_(z, ['maxHeartRateUsed']));
    poner('Zonas de FC', pisos.every(v => v !== null) ? pisos.map((v, i) => 'Z' + (i + 1) + ' ≥' + v).join(' · ') + (max !== null ? ' · FC máx ' + max : '') : '', datos.zonasFc);
  }
  return m;
}
// Zonas, clima y splits de una actividad → un renglón de "Detalle actividades"
function filaDetalle_(d) {
  const num = v => typeof v === 'number' && isFinite(v) ? v : null;
  let zonas = Array.isArray(d.zonas) ? d.zonas : null;
  if (!zonas && d.zonas && typeof d.zonas === 'object') { const l = hallar_(d.zonas, 'zones'); zonas = Array.isArray(l) ? l : null; }
  const z = [1, 2, 3, 4, 5].map(i => { const x = (zonas || []).find(y => y && y.zoneNumber === i); return x && num(x.secsInZone) !== null ? Math.round(x.secsInZone / 6) / 10 : ''; });
  const c = d.clima || {}, gC = v => v === null ? '' : Math.round((v > 50 ? (v - 32) * 5 / 9 : v) * 10) / 10;   // Garmin suele mandarla en °F
  const temp = num(primero_(c, ['temp', 'temperature'])), sens = num(primero_(c, ['apparentTemp', 'feelsLikeTemp', 'apparentTemperature']));
  const hum = num(primero_(c, ['relativeHumidity', 'humidity'])), desc = buscar_(c, 'weatherTypeDTO.desc') || buscar_(c, 'desc') || '';
  const vueltas = ((d.splits && (d.splits.lapDTOs || d.splits.laps)) || []).filter(v => num(v.distance) && v.distance >= 50 && num(v.duration));
  const porKm = vueltas.length > 0 && vueltas.slice(0, -1).every(v => v.distance >= 950 && v.distance <= 1050);
  const splits = vueltas.map((v, i) => {
    const km = v.distance / 1000, seg = Math.round(v.duration / km), r = Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
    const nombre = porKm ? (km < 0.95 ? (Math.round(km * 100) / 100) + ' km' : 'km ' + (i + 1)) : 'V' + (i + 1) + ' ' + (Math.round(km * 100) / 100) + ' km';
    return nombre + ' ' + r + (num(v.averageHR) ? ' FC ' + Math.round(v.averageHR) : '');
  }).join(' | ');
  return [d.id, String(d.fecha || '').slice(0, 10), d.tipo || '', d.nombre || '', gC(temp), gC(sens), hum === null ? '' : Math.round(hum), String(desc), z[0], z[1], z[2], z[3], z[4], splits,
    JSON.stringify({ zonas: d.zonas, clima: d.clima, splits: d.splits }).slice(0, 45000)];
}
function leerTabla_(nombre, cols) {
  const h = hoja_(nombre, cols);
  return h.getLastRow() > 1 ? h.getRange(2, 1, h.getLastRow() - 1, cols.length).getValues().filter(r => r[0] !== '') : [];
}
function escribirTabla_(nombre, cols, filas) {
  const h = hoja_(nombre, cols);
  h.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, cols.length).clearContent();
  if (filas.length) h.getRange(2, 1, filas.length, cols.length).setNumberFormat('@').setValues(filas.map(f => f.map(v => v === null || v === undefined ? '' : String(v))));
}
function complemento_(pedido) {
  const tz = zona_(), ahora = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');
  const estado = (ok, detalle) => {
    const h = hoja_('Estado', ['Dato', 'Valor']);
    h.getRange(8, 1, 3, 2).setValues([['Complemento: última', ahora], ['Complemento: resultado', ok ? 'Bien' : 'Error'], ['Complemento: detalle', detalle]]);
  };
  if (pedido.consulta === 'ids') return { ids: leerTabla_('Detalle actividades', DET_COLS).map(r => String(r[0])) };
  if (pedido.error) { estado(false, String(pedido.error).slice(0, 500)); return { texto: 'Aviso guardado en tu hoja' }; }
  const datos = pedido.datos || {}, desde = String(pedido.desde || ''), hasta = String(pedido.hasta || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) throw new Error('Fechas inválidas');
  const nuevas = armarComplemento_(datos, desde, hasta, tz), todas = leerComplemento_();
  Object.keys(nuevas).forEach(k => { todas[k] = Object.assign({}, todas[k] || {}, nuevas[k], { act: ahora }); });
  const h = hoja_('Complemento', COMP_COLS.map(c => c.t));
  h.getRange(1, 1, 1, COMP_COLS.length).setValues([COMP_COLS.map(c => c.t)]).setFontWeight('bold');
  const filas = Object.keys(todas).sort().map(k => COMP_COLS.map(c => todas[k][c.k] === undefined || todas[k][c.k] === null ? '' : todas[k][c.k]));
  if (filas.length) {
    if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, COMP_COLS.length).clearContent();
    COMP_TEXTO.forEach(k => h.getRange(2, COMP_COLS.findIndex(c => c.k === k) + 1, filas.length, 1).setNumberFormat('@'));
    h.getRange(2, 1, filas.length, COMP_COLS.length).setValues(filas);
  }
  // Métricas (lo último de cada una) y detalle de actividades (se van sumando; las nuevas arriba)
  const met = armarMetricas_(datos, hasta), nMet = Object.keys(met).length;
  if (nMet) {
    const actuales = {};
    leerTabla_('Métricas', MET_COLS).forEach(r => { actuales[r[0]] = r; });
    Object.keys(met).forEach(k => { actuales[k] = [k, met[k].f, met[k].r, JSON.stringify(met[k].j).slice(0, 45000)]; });
    escribirTabla_('Métricas', MET_COLS, Object.keys(actuales).sort().map(k => actuales[k]));
  }
  const nuevasAct = (datos.actividades || []).filter(d => d && d.id).map(filaDetalle_);
  const viejas = leerTabla_('Detalle actividades', DET_COLS);
  if (nuevasAct.length || viejas.length) {
    const porId = {};
    viejas.forEach(r => {
      r[1] = textoFecha_(r[1], tz);
      let j = null;
      try { j = JSON.parse(String(r[14] || '')); } catch (x) { j = null; }
      porId[String(r[0])] = j ? filaDetalle_({ id: String(r[0]), fecha: r[1], tipo: r[2], nombre: r[3], zonas: j.zonas, clima: j.clima, splits: j.splits }) : r;
    });
    nuevasAct.forEach(r => { porId[String(r[0])] = r; });
    escribirTabla_('Detalle actividades', DET_COLS, Object.keys(porId).map(k => porId[k]).sort((a, b) => String(b[1]).localeCompare(String(a[1]))).slice(0, 400));
  }
  const crudo = {};
  ['readiness', 'predicciones', 'endurance', 'hill', 'siestas'].forEach(x => { if (datos[x] !== undefined) crudo['comp_' + x] = ['comp_' + x, desde, hasta, JSON.stringify(datos[x]).slice(0, 45000)]; });
  const ultEstado = Object.keys(datos.estado || {}).filter(k => datos.estado[k]).sort().pop();
  if (ultEstado) crudo.comp_estado = ['comp_estado', ultEstado, ultEstado, JSON.stringify(datos.estado[ultEstado]).slice(0, 45000)];
  escribirCrudo_(crudo, tz);
  const errores = Object.keys(pedido.errores || {});
  const texto = Object.keys(nuevas).length + ' días en Complemento' + (nMet ? ' · ' + nMet + ' métricas' : '') + (nuevasAct.length ? ' · ' + nuevasAct.length + ' actividades con detalle' : '') +
    (errores.length ? ' · sin respuesta: ' + errores.join(', ') : '');
  estado(true, texto);
  return { texto: texto };
}
