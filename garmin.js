// Reloj Garmin: lo que manda tu hoja "Garmin 2026" (script/Garmin.gs, con la Personal API oficial de Garmin; solo lectura).
// Aparece como la pestaña "Reloj" en Progreso cuando lo conectas en Ajustes › Reloj Garmin. Si no lo conectas, nada cambia.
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
  if (TAB === 'Progreso' && PTAB === 'Reloj') pintarProgreso();
  try {
    GARMIN = await garminPedir(sincronizar ? 'sincronizar' : 'resumen');
    LS.set('gym_garmin_data', GARMIN); LS.set('gym_garmin_hora', Date.now());
    if (sincronizar) toast('Datos del reloj al día ✓');
  } catch (e) {
    GARMIN_ERROR = navigator.onLine === false ? 'Sin señal: ves lo último que llegó' : String(e && e.message || e);
  } finally {
    GARMIN_CARGANDO = false;
    if (TAB === 'Progreso' && PTAB === 'Reloj') pintarProgreso();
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
    cerrarModal(); PTAB = 'Reloj'; verTab('Progreso'); pintarProgreso();
  } catch (e) { toast('No se pudo: ' + String(e && e.message || e), 'error'); }
}
function quitarGarmin() {
  ['gym_garmin_api', 'gym_garmin_key', 'gym_garmin_data', 'gym_garmin_hora'].forEach(k => LS.del(k));
  GARMIN = null;
  if (PTAB === 'Reloj') PTAB = 'Semana';
  toast('Reloj desconectado'); abrirAjustes();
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

/* ===================== Pestaña Progreso › Reloj ===================== */
function progresoGarmin() {
  setTimeout(() => garminActualizar(false), 0);
  if (!GARMIN) return html`<div class="card"><div class="t1">${GARMIN_CARGANDO ? 'Trayendo tus datos del reloj…' : 'Aún no llegan datos del reloj'}</div>` +
    html`<div class="muted" style="margin-top:4px">${GARMIN_ERROR || 'Tu hoja "Garmin 2026" se sincroniza sola cada 4 horas.'}</div></div>`;
  const u = c => garminUltimo(c), num = v => v === null || v === undefined ? '—' : Math.round(v).toLocaleString('es-MX');
  const vs = (r, txt) => r && r.bien !== null ? html`${r.pct > 0 ? '+' : ''}${r.pct} % ${txt}` : r ? html`igual que tu promedio` : '';
  const su = u('sueno'), ps = u('psueno'), hv = u('hrv'), fr = u('fcr'), bb = u('bbmax'), es = u('estres'), pa = u('pasos');
  const dia = [su, hv, fr, bb].filter(Boolean).map(x => x.k).sort().pop();
  const rHrv = garminVsProm('hrv', true), rFc = garminVsProm('fcr', false);
  let h = html`<div class="card garmin-hoy"><div class="row between"><div><div class="t2">${dia === hoy() ? 'Hoy' : dia ? diaCorto(dia) : 'Último día'}</div>` +
    html`<div class="muted">${GARMIN.estado && GARMIN.estado.ultima ? 'Sincronizado ' + ddmm(String(GARMIN.estado.ultima).slice(0, 10)) + ' ' + String(GARMIN.estado.ultima).slice(11, 16) : ''}${GARMIN_CARGANDO ? ' · actualizando…' : ''}</div></div>` +
    html`<button class="btn ghost sm" ${on('garminSincronizar')}>${GARMIN_CARGANDO ? '…' : '↻ Ahora'}</button></div>` +
    (GARMIN_ERROR ? html`<div class="muted" style="color:var(--red);margin-top:6px">${GARMIN_ERROR}</div>` : '') +
    (GARMIN.estado && GARMIN.estado.ok === false ? html`<div class="muted" style="color:var(--red);margin-top:6px">Tu hoja avisa: ${GARMIN.estado.detalle}</div>` : '') +
    html`<div class="kpis" style="margin-top:10px">` +
    kpi(su ? horasTxt(su.v) : '—', 'Sueño', ps ? 'Puntaje ' + ps.v : '', ps ? ps.v >= 80 : su ? su.v >= 7 : false) +
    kpi(bb ? num(bb.v) : '—', 'Body Battery máx', u('bbmin') ? 'Mínimo ' + num(u('bbmin').v) : '', bb ? bb.v >= 70 : false) +
    kpi(hv ? num(hv.v) + ' ms' : '—', 'HRV de la noche', vs(rHrv, 'vs tu promedio'), !!(rHrv && rHrv.bien)) +
    kpi(fr ? num(fr.v) : '—', 'FC en reposo', vs(rFc, 'vs tu promedio'), !!(rFc && rFc.bien)) +
    kpi(es ? num(es.v) : '—', 'Estrés promedio', es ? (es.v <= 25 ? 'Descansado' : es.v <= 50 ? 'Bajo' : es.v <= 75 ? 'Medio' : 'Alto') : '', es ? es.v <= 50 : false) +
    kpi(pa ? num(pa.v) : '—', 'Pasos', pa && pa.k === hoy() ? 'Van hoy' : '', pa ? pa.v >= META_PASOS() : false) +
    html`</div>` + (hv ? html`<div class="muted" style="margin-top:8px">${estadoHrv()}</div>` : '') + '</div>' + tarjetaComplemento();
  // Tendencias de 30 días
  const graf = (campo, titulo, color, vacio, unidad) => {
    const s = garminSerie(campo, 30);
    const p = garminProm(campo, 7, false);
    return html`<div class="card chart"><div class="row between"><div class="t1">${titulo}</div>${p !== null ? html`<span class="pill num">7 días: ${campo === 'sueno' ? horasTxt(p) : num(p) + (unidad || '')}</span>` : ''}</div>` +
      (s.length >= 2 ? linea(s, false, color) : html`<div class="muted" style="margin-top:6px">${vacio}</div>`) + '</div>';
  };
  const rdy = garminComp('ready', 30);
  h += html`<h2>Últimos 30 días</h2>` +
    (rdy.length >= 2 ? html`<div class="card chart"><div class="t1">Training Readiness</div>${linea(rdy, false, 'var(--acc)')}</div>` : '') +
    graf('sueno', 'Sueño (horas)', 'var(--pri)', 'Aparece con 2 noches.') +
    graf('hrv', 'HRV de la noche (ms)', 'var(--ok)', 'Aparece con 2 noches con HRV.', ' ms') +
    graf('fcr', 'FC en reposo', 'var(--red)', 'Aparece con 2 días.') +
    graf('bbmax', 'Body Battery al despertar (máx.)', 'var(--cyan)', 'Aparece con 2 días.') +
    graf('estres', 'Estrés promedio', 'var(--acc)', 'Aparece con 2 días.');
  // Pasos: promedio diario por semana (lunes a domingo), 8 semanas
  const sem = garminSemanas('pasos', 8);
  if (sem.length >= 2) h += html`<div class="card chart"><div class="t1">Pasos al día (promedio por semana)</div>${barras(sem)}</div>`;
  const vo2 = garminSerie('vo2', 90);
  if (vo2.length) {
    const ult = vo2[vo2.length - 1], antes = vo2.find(x => difDias(x.k, ult.k) <= 30) || vo2[0], cambio = Math.round((ult.v - antes.v) * 10) / 10;
    h += html`<div class="kpis">${kpi(ult.v.toFixed(1), 'VO2 max', antes.k !== ult.k ? (cambio > 0 ? '+' : '') + cambio + ' desde el ' + ddmm(antes.k) : 'Cambia despacio: mira la tendencia', cambio >= 0)}</div>`;
  }
  // Actividades
  const act = (GARMIN.actividades || []).slice(0, 12);
  h += tarjetaForma();
  h += html`<h2>Actividades del reloj</h2><div class="card">${act.length ? act.map(a => crudo(html`<div class="garmin-act"><div style="flex:1;min-width:0">` +
    html`<div class="t1" style="font-size:15px">${nombreTipo(a.tipo)} · ${a.nom}</div>` +
    html`<div class="muted num">${diaCorto(a.f)} ${a.h}${a.km ? ' · ' + a.km + ' km' : ''}${a.min ? ' · ' + Math.round(a.min) + ' min' : ''}${a.ritmo ? ' · ' + a.ritmo + '/km' : ''}${a.fc ? ' · FC ' + Math.round(a.fc) : ''}</div></div>` +
    (a.aer ? html`<span class="pill num" title="Efecto aeróbico">${a.aer.toFixed(1)}</span>` : '') + '</div>' + detalleActividad(a.id)))
    : html`<div class="muted">Sin actividades en los últimos días.</div>`}</div>`;
  h += html`<div class="muted" style="text-align:center;font-size:12px;margin:10px 0">Datos de tu reloj por la Personal API oficial de Garmin (solo lectura). ` +
    (GARMIN.estadoComplemento ? html`Readiness, Training Status, carga y predicciones llegan del complemento (no oficial).</div>`
      : html`No incluye Training Readiness ni Training Status: esos solo están en tu reloj y en Garmin Connect.</div>`);
  return h;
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

/* ----- Complemento (no oficial): Readiness, Training Status, carga, predicciones ----- */
function garminComp(campo, n) {
  const c = (GARMIN && GARMIN.complemento) || [];
  return c.slice(-n).filter(x => typeof x[campo] === 'number').map(x => ({ d: ddmm(x.f), k: x.f, v: x[campo] }));
}
// El último día que trae ese dato (texto o número)
function compUltimo(campo) {
  const c = ((GARMIN && GARMIN.complemento) || []).filter(x => x[campo] !== undefined && x[campo] !== '');
  return c.length ? c[c.length - 1] : null;
}
function tarjetaComplemento() {
  const ec = GARMIN && GARMIN.estadoComplemento;
  if (!ec) return '';
  const r = compUltimo('ready'), st = compUltimo('estado'), cg = compUltimo('aguda'), pr = compUltimo('p5'), en = compUltimo('endurance'), hi = compUltimo('hill');
  const cuando = x => x && x.f !== hoy() ? ' · ' + diaCorto(x.f) : '';
  let h = html`<div class="card"><div class="row between"><div class="t2">Readiness y carga</div><span class="pill">No oficial</span></div>` +
    (ec.ok ? '' : html`<div class="muted" style="color:var(--red);margin-top:6px">${ec.detalle}</div>`) +
    html`<div class="kpis" style="margin-top:10px">` +
    kpi(r ? String(Math.round(r.ready)) : '—', 'Training Readiness', r ? (r.readyNivel || '') + cuando(r) : 'Sin dato aún', !!(r && r.ready >= 60)) +
    kpi(st ? st.estado : '—', 'Training Status', st ? cuando(st).replace(' · ', '') : '', !!(st && /Productivo|En pico|Mantenimiento/.test(st.estado))) +
    kpi(r && typeof r.recup === 'number' ? (r.recup ? horasTxt(r.recup) : 'Listo') : '—', 'Recuperación', 'Lo que pide tu reloj', !!(r && r.recup === 0)) +
    kpi(cg ? Math.round(cg.aguda) + ' / ' + Math.round(cg.cronica || 0) : '—', 'Carga aguda / crónica', cg ? (cg.cargaEstado || '') + (typeof cg.ratio === 'number' ? ' · ratio ' + cg.ratio : '') : '', !!(cg && cg.cargaEstado === 'Óptima')) +
    html`</div>`;
  if (pr) h += html`<div class="muted num" style="margin-top:8px">Predicciones: 5K ${pr.p5} · 10K ${pr.p10 || '—'} · 21K ${pr.p21 || '—'} · 42K ${pr.p42 || '—'}</div>`;
  if (en || hi) h += html`<div class="muted num" style="margin-top:4px">${en ? 'Endurance ' + Math.round(en.endurance) : ''}${en && hi ? ' · ' : ''}${hi ? 'Hill Score ' + Math.round(hi.hill) : ''}</div>`;
  if (ec.ultima) h += html`<div class="muted" style="margin-top:4px;font-size:12px">Complemento: ${ddmm(String(ec.ultima).slice(0, 10))} ${String(ec.ultima).slice(11, 16)}</div>`;
  return h + '</div>';
}

/* ----- Complemento: "Tu forma" (pestaña Métricas de tu hoja) y detalle de cada actividad ----- */
const ORDEN_FORMA = ['Récords personales', 'Umbral de lactato', 'Aclimatación al calor', 'Running tolerance', 'Balance de carga (4 semanas)',
  'Economía de carrera', 'Edad física', '1RM estimado', 'Zonas de FC', 'Totales de por vida'];
function tarjetaForma() {
  const met = (GARMIN && GARMIN.metricas) || [];
  if (!met.length) return '';
  const pos = m => { const i = ORDEN_FORMA.indexOf(m.m); return i < 0 ? (m.m.indexOf('Tenis') === 0 ? 4.5 : 99) : i; };
  return html`<h2>Tu forma</h2><div class="card">` + met.slice().sort((a, b) => pos(a) - pos(b)).map(m =>
    crudo(html`<div class="garmin-act" style="display:block"><div class="t1" style="font-size:14px">${m.m}</div><div class="muted num" style="margin-top:2px">${m.r}</div></div>`)).join('') +
    html`<div class="muted" style="font-size:12px;margin-top:6px">Del complemento (no oficial). Se actualiza una vez al día.</div></div>`;
}
const COLOR_ZONA = ['var(--line)', 'var(--cyan)', 'var(--ok)', 'var(--acc)', 'var(--red)'];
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
