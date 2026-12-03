/* Peso de la báscula (Health Connect, APK): de todos los pesajes que lee el celular se queda SOLO con los de la app de
   tu báscula Femmto y elige uno por día (zona America/Hermosillo):
   - el primer pesaje antes de las 10:00 am (tu peso en ayunas);
   - si ese día no hubo ninguno antes de las 10, el primero del día.
   El peso de cualquier otra app (Garmin Connect, Google Fit…) se ignora. Funciones puras y globales (las pruebas
   de Node lo cargan con vm). (Parte de la app: se carga antes de app.js; ver el orden en index.html) */
const BASCULA_APP = 'com.femmto.app';
// Hermosillo es UTC−7 todo el año (Sonora no cambia de horario): la hora local sale sin depender del celular
const HMO_MS = 7 * 3600e3;
function horaHermosillo(ts) {
  const ms = new Date(ts).getTime();
  if (!isFinite(ms)) return null;
  const d = new Date(ms - HMO_MS);
  return { k: d.toISOString().slice(0, 10), h: d.getUTCHours() + d.getUTCMinutes() / 60, ms: ms };
}
// pesos: [{ ts: '2026-12-03T13:40:00Z', kg: 73.912, fuente: 'com.femmto.app' }] → [{ k: '2026-12-03', kg: 73.91, hora: '06:40' }]
function pesosDeBascula(pesos, app) {
  app = app || BASCULA_APP;
  const porDia = {};
  (pesos || []).forEach(p => {
    const kg = Number(p && p.kg);
    if (!p || p.fuente !== app || !(kg >= 25 && kg <= 300)) return;
    const t = horaHermosillo(p.ts);
    if (t) (porDia[t.k] = porDia[t.k] || []).push({ kg: kg, h: t.h, ms: t.ms });
  });
  return Object.keys(porDia).sort().map(k => {
    const dia = porDia[k].sort((a, b) => a.ms - b.ms), x = dia.find(p => p.h < 10) || dia[0];
    const hh = Math.floor(x.h), mm = Math.round((x.h - hh) * 60);
    return { k: k, kg: Math.round(x.kg * 100) / 100, hora: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') };
  });
}
