// script/Garmin.gs (la hoja "Garmin 2026"): se corre fuera de Google con Garmin, la hoja y Apps Script simulados.
// Los datos son ficticios. node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CODIGO = fs.readFileSync(path.join(__dirname, '..', 'script', 'Garmin.gs'), 'utf8');
const TZ = 'America/Hermosillo';

function fmtFecha(d, tz, f) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map(x => [x.type, x.value]));
  const dia = p.year + '-' + p.month + '-' + p.day;
  return f === 'yyyy-MM-dd' ? dia : dia + ' ' + p.hour + ':' + p.minute;
}
// Hoja en memoria
function libro() {
  const hojas = {};
  const hoja = nombre => {
    const celdas = [];
    const h = {
      _celdas: celdas,
      getLastRow: () => celdas.length,
      getRange: (r, c, nr, nc) => ({
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => ((celdas[r - 1 + i] || [])[c - 1 + j] ?? ''))),
        setValues: v => { v.forEach((fila, i) => { celdas[r - 1 + i] = celdas[r - 1 + i] || []; fila.forEach((x, j) => { celdas[r - 1 + i][c - 1 + j] = x; }); }); return h.getRange(r, c, nr, nc); },
        clearContent: () => { for (let i = 0; i < nr; i++) if (celdas[r - 1 + i]) for (let j = 0; j < nc; j++) celdas[r - 1 + i][c - 1 + j] = ''; },
        setFontWeight: () => h.getRange(r, c, nr, nc), setNumberFormat: () => h.getRange(r, c, nr, nc)
      })
    };
    // getLastRow cuenta solo filas con algo
    h.getLastRow = () => { let n = celdas.length; while (n > 0 && !(celdas[n - 1] || []).some(x => x !== '' && x !== undefined)) n--; return n; };
    return h;
  };
  return {
    hojas,
    getSheetByName: n => hojas[n] || null,
    insertSheet: n => (hojas[n] = hoja(n)),
    getSpreadsheetTimeZone: () => TZ
  };
}
// Respuestas de Garmin (forma parecida a la real; valores inventados)
const DIA = '2026-12-01', AYER = '2026-11-30';
const RESP = {
  '/usersummary-service/v2/dailysummaries': { data: [
    { calendarDate: AYER, totalSteps: 11234, restingHeartRate: 52, maxHeartRate: 171, averageStressLevel: 28, bodyBatteryHighestValue: 88, bodyBatteryLowestValue: 21,
      bodyBatteryChargedValue: 60, bodyBatteryDrainedValue: 67, sleepingSeconds: 25200, activeKilocalories: 740, totalKilocalories: 2530,
      moderateIntensityMinutes: 20, vigorousIntensityMinutes: 35, floorsAscended: 9 },
    { calendarDate: DIA, totalSteps: 8000, restingHeartRate: 50 },
    // Forma real del resumen v2 (anidado), como lo contestó Garmin el 02/12/2026; valores inventados
    { calendarDate: '2026-11-28', movement: { steps: { goal: 8040, value: 7857 }, floorsAscended: { goal: 10, value: 1 } },
      calories: { burnedResting: 2099, burnedActive: 398, burnedTotal: 2497 }, heartRate: { minValue: 52, maxValue: 132, restingValue: 54 },
      intensityMinutes: { goal: 150, moderate: 43, vigorous: 4 }, stress: { avgLevel: 38, maxLevel: 99 },
      bodyBattery: { minValue: 8, maxValue: 59, chargedValue: 46, drainedValue: 52, activityEvents: [{ bodyBatteryImpact: 54 }] },
      respiration: { avgValue: 16 }, pulseOx: { avgValue: 98 } } ] },
  '/sleep-service/sleep/dailySleepSummariesByDate': [
    { dailySleepDTO: { calendarDate: AYER, sleepTimeSeconds: 25920, deepSleepSeconds: 5400, lightSleepSeconds: 14400, remSleepSeconds: 6120, awakeSleepSeconds: 900 },
      sleepScores: { overall: { value: 84, qualifierKey: 'GOOD' } } } ],
  '/hrv-service/hrv/daily/': { hrvSummaries: [ { calendarDate: AYER, lastNightAvg: 61, weeklyAvg: 58, status: 'BALANCED' }, { calendarDate: DIA, lastNightAvg: 66, weeklyAvg: 59, status: 'BALANCED' } ] },
  '/wellness-service/wellness/bodyBattery/reports/daily': [ { date: DIA, charged: 70, drained: 15 } ],
  '/usersummary-service/stats/stress/daily/': [ { calendarDate: DIA, values: { overallStressLevel: 24 } } ],
  '/usersummary-service/stats/steps/daily/': [ { calendarDate: AYER, totalSteps: 11234 }, { calendarDate: DIA, totalSteps: 8100 } ],
  '/metrics-service/metrics/maxmet/daily/': [ { generic: { calendarDate: AYER, vo2MaxPreciseValue: 51.4, vo2MaxValue: 51 } } ],
  '/weight-service/weight/range/': { dailyWeightSummaries: [ { summaryDate: AYER, latestWeight: { calendarDate: AYER, weight: 72400 } } ] },
  '/activitylist-service/activities/search/activities': [
    { activityId: 900001, activityName: 'Hermosillo Running', startTimeLocal: AYER + ' 06:01:12', activityType: { typeKey: 'running' },
      distance: 8040, duration: 2895, averageHR: 151, maxHR: 172, calories: 560, aerobicTrainingEffect: 3.4, anaerobicTrainingEffect: 1.1,
      activityTrainingLoad: 142.6, elevationGain: 31, averageRunningCadenceInStepsPerMinute: 168.4 },
    { activityId: 900002, activityName: 'Fuerza', startTimeLocal: DIA + ' 05:55:00', activityType: { typeKey: 'strength_training' }, duration: 4200, averageHR: 112, calories: 310 } ]
};
function preparar(opciones) {
  const o = opciones || {};
  const props = Object.assign({ GARMIN_API_KEY: 'key-de-prueba', CLAVE: 'clave-larga-123' }, o.props || {});
  const llamadas = [], ss = libro(), cache = {};
  const jwt = 'x.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 86400 })).toString('base64url') + '.y';
  let tokens = 0;
  const ctx = {
    Utilities: {
      formatDate: fmtFecha,
      base64DecodeWebSafe: s => Array.from(Buffer.from(s.replace(/=+$/, ''), 'base64url')),
      newBlob: b => ({ getDataAsString: () => Buffer.from(b).toString('utf8') })
    },
    UrlFetchApp: {
      fetch: (url, op) => {
        llamadas.push({ url: url, op: op });
        const resp = (code, cuerpo) => ({ getResponseCode: () => code, getContentText: () => typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) });
        if (url.includes('/personalapitoken-service/')) {
          tokens++;
          if (o.keyMala) return resp(401, 'no');
          return resp(200, jwt + '\n');
        }
        if (o.caducado && op.headers.Authorization === 'Bearer viejo') return resp(401, '');
        const ruta = url.replace('https://personal.connectapi.garmin.com', '');
        const k = Object.keys(RESP).find(p => ruta.startsWith(p));
        return k ? resp(200, RESP[k]) : resp(404, 'no existe');
      }
    },
    SpreadsheetApp: { getActive: () => ss, getUi: () => { throw new Error('sin UI en pruebas'); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ texto: t, setMimeType() { return this; } }) },
    ScriptApp: {}
  };
  const api = vm.runInNewContext(CODIGO + '\n;({ sincronizar_, doPost, resumen_, porFecha_, filaActividad_, token_ })', ctx);
  return { api, ss, props, llamadas, tokens: () => tokens };
}
const json = x => JSON.parse(JSON.stringify(x));

test('Garmin.gs: sincroniza y llena Diario con los datos de cada servicio', () => {
  const { api, ss, llamadas } = preparar();
  const r = api.sincronizar_();
  assert.ok(r.ok, r.texto);
  // primera vez: 90 días en tramos de 28 → 4 llamadas por servicio
  assert.strictEqual(llamadas.filter(l => l.url.includes('/hrv-service/')).length, 4);
  assert.match(llamadas.find(l => l.url.includes('dailysummaries')).op.headers.Authorization, /^Bearer x\./);
  const res = json(api.resumen_());
  const ayer = res.dias.find(d => d.f === AYER), hoy = res.dias.find(d => d.f === DIA);
  assert.deepStrictEqual(
    { pasos: ayer.pasos, fcr: ayer.fcr, fcm: ayer.fcm, estres: ayer.estres, bbmax: ayer.bbmax, bbmin: ayer.bbmin, sueno: ayer.sueno, prof: ayer.prof,
      rem: ayer.rem, psueno: ayer.psueno, hrv: ayer.hrv, hrvs: ayer.hrvs, hrve: ayer.hrve, vo2: ayer.vo2, peso: ayer.peso, mint: ayer.mint, kcala: ayer.kcala },
    { pasos: 11234, fcr: 52, fcm: 171, estres: 28, bbmax: 88, bbmin: 21, sueno: 7.2, prof: 1.5, rem: 1.7, psueno: 84, hrv: 61, hrvs: 58, hrve: 'BALANCED',
      vo2: 51.4, peso: 72.4, mint: 90, kcala: 740 });
  // los pasos del servicio de pasos mandan sobre el resumen; el estrés del día llega del servicio de estrés; Body Battery de su reporte
  assert.strictEqual(hoy.pasos, 8100);
  assert.strictEqual(hoy.estres, 24);
  assert.strictEqual(hoy.bbc, 70);
  assert.strictEqual(hoy.hrv, 66);
  assert.ok(ss.getSheetByName('Crudo').getLastRow() >= 9, 'guarda lo que contestó Garmin por servicio');
  assert.strictEqual(res.estado.ok, true);
});

test('Garmin.gs: entiende el resumen diario anidado (v2)', () => {
  const { api, ss } = preparar();
  api.sincronizar_();
  const d = json(api.resumen_()).dias.find(x => x.f === '2026-11-28');
  assert.deepStrictEqual([d.pasos, d.fcr, d.fcm, d.estres, d.bbmax, d.bbmin, d.bbc, d.bbg, d.kcala, d.kcalt, d.mint, d.pisos, d.resp, d.spo2],
    [7857, 54, 132, 38, 59, 8, 46, 52, 398, 2497, 51, 1, 16, 98]);
  assert.strictEqual(ss.getSheetByName('Diario')._celdas[0].slice(-2).join('|'), 'Respiración promedio (rpm)|SpO2 promedio (%)');
});

test('Garmin.gs: actividades con ritmo solo cuando es carrera', () => {
  const { api } = preparar();
  api.sincronizar_();
  const act = json(api.resumen_().actividades);
  assert.strictEqual(act[0].id, '900002', 'la más reciente primero');
  const corrida = act.find(a => a.id === '900001');
  assert.deepStrictEqual([corrida.km, corrida.min, corrida.ritmo, corrida.fc, corrida.carga, corrida.tipo], [8.04, 48.3, '6:00', 151, 142.6, 'running']);
  assert.strictEqual(act[0].ritmo, '');
});

test('Garmin.gs: una segunda vuelta solo pide 7 días y no borra lo que ya estaba', () => {
  const { api, llamadas } = preparar();
  api.sincronizar_();
  const antes = llamadas.length;
  api.sincronizar_();
  const nuevas = llamadas.slice(antes).filter(l => l.url.includes('/hrv-service/'));
  assert.strictEqual(nuevas.length, 1);
  assert.strictEqual(json(api.resumen_()).dias.find(d => d.f === AYER).psueno, 84);
});

test('Garmin.gs: key caducada → error claro en Estado, sin datos inventados', () => {
  const { api } = preparar({ keyMala: true });
  const r = api.sincronizar_();
  assert.strictEqual(r.ok, false);
  assert.match(r.texto, /no aceptó tu key/);
  const res = json(api.resumen_());
  assert.strictEqual(res.estado.ok, false);
  assert.strictEqual(res.dias.length, 0);
});

test('Garmin.gs: token guardado que Garmin ya no acepta → pide otro una vez', () => {
  const t = preparar({ caducado: true, props: { GARMIN_TOKEN: 'viejo', GARMIN_TOKEN_EXP: String(Date.now() / 1000 + 50000) } });
  const r = t.api.sincronizar_();
  assert.ok(r.ok, r.texto);
  assert.strictEqual(t.tokens(), 1);
});

test('Garmin.gs 1.2: el complemento llena su pestaña y la app lo recibe', () => {
  const { api, ss } = preparar();
  api.sincronizar_();
  const pedir = cuerpo => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(Object.assign({ k: 'clave-larga-123', action: 'complemento' }, cuerpo)) } }).texto);
  // Forma de python-garminconnect 0.3.21 (valores inventados)
  const datos = {
    readiness: [
      { calendarDate: AYER, timestampLocal: AYER + 'T05:01:00.0', level: 'MODERATE', score: 55, recoveryTime: 1440, inputContext: 'AFTER_WAKEUP_RESET' },
      { calendarDate: AYER, timestampLocal: AYER + 'T15:00:00.0', level: 'LOW', score: 30, recoveryTime: 600, inputContext: 'UPDATE_REALTIME_VARIABLES' },
      { calendarDate: DIA, timestampLocal: DIA + 'T12:00:00.0', level: 'HIGH', score: 77, recoveryTime: 0 } ],
    estado: { [AYER]: { mostRecentTrainingStatus: { latestTrainingStatusData: { 3624713343: { calendarDate: AYER, trainingStatus: 7,
      trainingStatusFeedbackPhrase: 'PRODUCTIVE_3', acuteTrainingLoadDTO: { acwrPercent: 120, acwrStatus: 'HIGH', dailyTrainingLoadAcute: 812,
      dailyTrainingLoadChronic: 676, dailyAcuteChronicWorkloadRatio: 1.2 } } } } }, [DIA]: null },
    predicciones: { calendarDate: DIA, time5K: 1530, time10K: 3250, timeHalfMarathon: 7320, timeMarathon: 15900 },
    endurance: { startDate: DIA, overallScore: 5600 }, hill: { calendarDate: DIA, overallScore: 48 } };
  const r = pedir({ desde: AYER, hasta: DIA, datos: datos, errores: { ['estado ' + DIA]: 'GarminConnectConnectionError: 404' } });
  assert.ok(r.ok, r.error);
  const res = json(api.resumen_()), a = res.complemento.find(x => x.f === AYER), h = res.complemento.find(x => x.f === DIA);
  assert.deepStrictEqual([a.ready, a.readyNivel, a.recup, a.estado, a.aguda, a.cronica, a.ratio, a.cargaEstado], [55, 'Moderado', 24, 'Productivo', 812, 676, 1.2, 'Alta']);
  assert.deepStrictEqual([h.ready, h.p5, h.p10, h.p21, h.p42, h.endurance, h.hill], [77, '25:30', '54:10', '2:02:00', '4:25:00', 5600, 48]);
  assert.strictEqual(res.estadoComplemento.ok, true);
  assert.match(res.estadoComplemento.detalle, /2 días en Complemento · sin respuesta: estado/);
  assert.strictEqual(res.estado.ok, true, 'el estado de la sincronización oficial no se pisa');
  // Si el token del complemento ya no sirve, queda el aviso y los datos de antes siguen
  pedir({ error: 'El token de Garmin ya no sirve' });
  const res2 = json(api.resumen_());
  assert.strictEqual(res2.estadoComplemento.ok, false);
  assert.match(res2.estadoComplemento.detalle, /token/);
  assert.strictEqual(res2.complemento.length, 2);
  assert.strictEqual(ss.getSheetByName('Crudo')._celdas.some(f => f[0] === 'comp_estado'), true);
});

test('Garmin.gs 1.3: lo que manda complemento.py llena Complemento, Métricas y Detalle actividades', () => {
  // tests/complemento-ejemplo.json: salida real de complemento.py contra un Garmin simulado (valores inventados)
  const ej = JSON.parse(fs.readFileSync(path.join(__dirname, 'complemento-ejemplo.json'), 'utf8'));
  const { api, ss } = preparar();
  api.sincronizar_();
  const pedir = cuerpo => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(Object.assign({ k: 'clave-larga-123', action: 'complemento' }, cuerpo)) } }).texto);
  assert.deepStrictEqual(pedir({ consulta: 'ids' }).result.ids, [], 'al principio no hay actividades con detalle');
  const r = pedir(ej);
  assert.ok(r.ok, r.error);
  assert.match(r.result.texto, /métricas · 2 actividades con detalle/);
  assert.deepStrictEqual(pedir({ consulta: 'ids' }).result.ids.sort(), ['900001', '900002']);
  const res = json(api.resumen_()), hoyC = res.complemento.find(x => x.f === ej.hasta);
  assert.deepStrictEqual([hoyC.calor, hoyC.ltFc, hoyC.ltRitmo, hoyC.edadFisica, hoyC.siestaMin, hoyC.endurance], [62, 171, '4:55', 21.4, 25, 5400]);
  assert.strictEqual(hoyC.economia, undefined, 'sin economía de carrera no se inventa');
  const m = Object.fromEntries(res.metricas.map(x => [x.m, x.r]));
  assert.match(m['Récords personales'], /^5K 24:12 \(21\/11\/26\) · 21K 1:58:21 \(29\/11\/26\) · Más larga 21[.,]1 km$/);
  assert.strictEqual(m['Tenis: Pegasus 41'], '312.4 km de 800 · 25 actividades');
  assert.strictEqual(m['Balance de carga (4 semanas)'], 'Aeróbico bajo 311 · Aeróbico alto 820 · Anaeróbico 40 · Te falta aeróbico bajo');
  assert.strictEqual(m['1RM estimado'], 'bench press 80 kg · squat 100 kg');
  assert.match(m['Economía de carrera'], /no mandó datos/);
  assert.strictEqual(m['Aclimatación al calor'], '62 %');
  assert.strictEqual(m['Umbral de lactato'], 'FC 171 · 4:55/km');
  assert.strictEqual(m['Edad física'], '21.4 (edad real 23) · alcanzable 20');
  assert.match(m['Totales de por vida'], /^1,234[.,]5 km · 2,100,000 pasos · 98 días activos$/);
  assert.strictEqual(m['Zonas de FC'], 'Z1 ≥101 · Z2 ≥121 · Z3 ≥141 · Z4 ≥161 · Z5 ≥176 · FC máx 196');
  assert.match(m['Running tolerance'], /weeklyRunningLoad: 410/);
  const corrida = res.detalles.find(d => d.id === '900001'), fuerza = res.detalles.find(d => d.id === '900002');
  assert.deepStrictEqual([corrida.temp, corrida.sens, corrida.hum, corrida.clima, corrida.z], [28.9, 31.1, 35, 'Soleado', [2, 15, 25, 6, 0]]);
  assert.strictEqual(corrida.splits, 'km 1 5:58 FC 148 | km 2 5:52 FC 155', 'una vuelta de menos de 50 m no cuenta');
  assert.strictEqual(fuerza.splits, '');
  // Las tablas guardan lo que mandó Garmin para que Claude lo pueda leer
  const met = ss.getSheetByName('Métricas')._celdas;
  assert.strictEqual(met[0][3], 'Lo que mandó Garmin');
  assert.ok(met.some(f => f[0] === 'Running tolerance' && String(f[3]).includes('maxRecommendedLoad')));
});

test('Garmin.gs 1.4: con la forma real de Garmin (07/12/2026): sin NONE, ratio calculado, lo que aún no calcula e intervalos', () => {
  // Misma forma que mandó Garmin en la primera corrida real del complemento; valores inventados
  const { api, ss } = preparar();
  api.sincronizar_();
  const pedir = cuerpo => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(Object.assign({ k: 'clave-larga-123', action: 'complemento' }, cuerpo)) } }).texto);
  const antes = '2026-11-25', d1 = '2026-12-06', d2 = '2026-12-07';
  // Una fila vieja como la que dejó 1.3 (NONE, recuperación sin puntaje, ratio de la barra de Garmin)
  ss.insertSheet('Complemento');
  pedir({ desde: antes, hasta: antes, datos: { readiness: [{ calendarDate: antes, level: 'NONE', recoveryTime: 0 }] } });
  ss.getSheetByName('Complemento')._celdas[1] = [antes, '', 'NONE', 0, 'Sin estado', 300, 300, 0.42, 'NONE'];
  // Una actividad que 1.3 ya había guardado con sus splits mal etiquetados: se recalcula con lo que mandó Garmin
  const vieja = ['555', antes, 'running', 'Intervalos', '', '', '', '', '', '', '', '', '', '0.49 km 10:07 FC 131 | 0 km 87:41 FC 127',
    JSON.stringify({ zonas: [], clima: {}, splits: { lapDTOs: [{ distance: 490, duration: 297, averageHR: 131 }, { distance: 1940, duration: 600, averageHR: 170 }, { distance: 3, duration: 15, averageHR: 127 }] } })];
  ss.insertSheet('Detalle actividades')._celdas.push(['ID'], vieja);
  const estadoReal = (f, aguda, cronica) => ({ mostRecentTrainingStatus: { latestTrainingStatusData: { 3624713343: { calendarDate: f, trainingStatus: 4,
    trainingStatusFeedbackPhrase: 'MAINTAINING_2', acuteTrainingLoadDTO: { acwrPercent: 33, acwrStatus: 'OPTIMAL', dailyTrainingLoadAcute: aguda,
    maxTrainingLoadChronic: 534, minTrainingLoadChronic: 284.8, dailyTrainingLoadChronic: cronica, dailyAcuteChronicWorkloadRatio: null } } } },
    mostRecentTrainingLoadBalance: { metricsTrainingLoadBalanceDTOMap: { 3624713343: { monthlyLoadAerobicLow: 50.4, monthlyLoadAerobicHigh: 400.2, monthlyLoadAnaerobic: 60.1,
      monthlyLoadAerobicLowTargetMin: 170, monthlyLoadAerobicLowTargetMax: 360, monthlyLoadAerobicHighTargetMin: 300, monthlyLoadAerobicHighTargetMax: 490,
      monthlyLoadAnaerobicTargetMin: 150, monthlyLoadAnaerobicTargetMax: 270, trainingBalanceFeedbackPhrase: 'AEROBIC_LOW_SHORTAGE' } } } });
  const r = pedir({ desde: d1, hasta: d2, errores: {}, datos: {
    readiness: [{ calendarDate: d1, level: 'NONE', recoveryTime: 0 }, { calendarDate: d2, level: 'LOW', score: 45, recoveryTime: 1580, inputContext: 'AFTER_WAKEUP_RESET' }],
    estado: { [d1]: estadoReal(d1, 360, 370), [d2]: estadoReal(d2, 300, 360) },
    endurance: { calendarDate: d2, overallScore: null, classification: 0 }, hill: { calendarDate: d2, overallScore: null, enduranceScore: null },
    tolerancia: [], balance: estadoReal(d2, 300, 360),
    actividades: [{ id: '777', tipo: 'running', fecha: d1 + ' 06:00', nombre: '3x10:00 Tempo', zonas: [{ zoneNumber: 4, secsInZone: 1400 }], clima: { temp: 61, relativeHumidity: 51 },
      splits: { lapDTOs: [{ distance: 490, duration: 297, averageHR: 130 }, { distance: 1940, duration: 600, averageHR: 170 }, { distance: 110, duration: 184, averageHR: 142 },
        { distance: 2, duration: 10, averageHR: 127 }] } }] } });
  assert.ok(r.ok, r.error);
  const res = json(api.resumen_()), c = Object.fromEntries(res.complemento.map(x => [x.f, x]));
  assert.deepStrictEqual([c[antes].readyNivel, c[antes].recup, c[antes].ratio, c[antes].cargaEstado], [undefined, undefined, 1, undefined], 'la fila vieja queda limpia');
  assert.deepStrictEqual([c[d1].ready, c[d1].readyNivel, c[d1].recup, c[d1].ratio], [undefined, undefined, undefined, 0.97]);
  assert.deepStrictEqual([c[d2].ready, c[d2].readyNivel, c[d2].recup, c[d2].estado, c[d2].ratio, c[d2].cargaEstado], [45, 'Bajo', 26.3, 'Mantenimiento', 0.83, 'Óptima']);
  const m = Object.fromEntries(res.metricas.map(x => [x.m, x.r]));
  assert.strictEqual(m['Balance de carga (4 semanas)'], 'Aeróbico bajo 50 (meta 170–360) · Aeróbico alto 400 (meta 300–490) · Anaeróbico 60 (meta 150–270) · Te falta aeróbico bajo');
  assert.match(m['Running tolerance'], /aún no la calcula/);
  assert.strictEqual(m['Endurance Score'], 'Garmin aún no lo calcula');
  assert.strictEqual(m['Hill Score'], 'Garmin aún no lo calcula');
  const t = res.detalles.find(x => x.id === '777');
  assert.strictEqual(t.splits, 'V1 0.49 km 10:06 FC 130 | V2 1.94 km 5:09 FC 170 | V3 0.11 km 27:53 FC 142', 'intervalos: V1, V2… y sin la vuelta de 2 m');
  assert.deepStrictEqual([t.temp, t.hum, t.z[3]], [16.1, 51, 23.3]);
  assert.strictEqual(res.detalles.find(x => x.id === '555').splits, 'V1 0.49 km 10:06 FC 131 | V2 1.94 km 5:09 FC 170', 'lo viejo se recalcula');
});

test('Garmin.gs: la app necesita la clave; 10 errores bloquean', () => {
  const { api } = preparar();
  api.sincronizar_();
  const pedir = (k, action) => JSON.parse(api.doPost({ postData: { contents: JSON.stringify({ k: k, action: action || 'resumen' }) } }).texto);
  assert.strictEqual(pedir('mala').ok, false);
  const bien = pedir('clave-larga-123');
  assert.strictEqual(bien.ok, true);
  assert.ok(bien.result.dias.length >= 2);
  assert.strictEqual(JSON.stringify(bien).includes('key-de-prueba'), false, 'la key nunca sale');
  for (let i = 0; i < 10; i++) pedir('mala');
  assert.match(pedir('clave-larga-123').error, /espera 15 minutos/);
});
