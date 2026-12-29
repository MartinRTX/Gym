// Peso para empezar en un ejercicio nuevo (v13.6): el recuadro de la tarjeta, de cuál ejercicio sale y poder elegir otro.
// La cuenta vive en peso-teorico.js. Nunca se llena solo: tú tocas «Usar». Se apaga en Ajustes › Entrenamiento.
// (Parte de la app: se carga después de varias-maquinas.js; ver el orden en index.html)

// Tu fuerza de ahora en un ejercicio: la de en medio de tus últimas 3 veces (un día suelto no manda)
function fuerzaDe(ex) {
  const h = (ex.hist || []).slice(-3).map(x => x.e1).filter(x => x > 0).sort((a, b) => a - b), u = (ex.hist || []).slice(-1)[0];
  return { ej: ex, e1: h.length ? h[Math.floor((h.length - 1) / 2)] : Number(ex.ultE1) || 0, dias: u ? diasDesdeDM(u.d) : null, veces: (ex.hist || []).length };
}
const sinHistorial = ex => !ex.anterior.some(a => a.t !== 'C');
// Otra máquina para el mismo ejercicio: solo orienta lo que haces en la de siempre, con el margen más amplio
function refsInicio(ex) {
  if (ex.maq) return ex.gral && ex.gral.ultE1 > 0 && Number(ex.inc) >= 0 ? [{ ej: ex, otraMaq: true, nivel: 'baja', e1: ex.gral.ultE1, bajo: 0.6, alto: 0.95 }] : [];
  return PESO_TEORICO.referencias(ex, DATA.exercises.filter(e => e.name !== ex.name && !(sinHistorial(e) && !(e.hist || []).length)).map(fuerzaDe));
}
const rangoInicio = (ex, r) => { const st = state[ex.name], u = st ? st.unit : ex.unit; return Object.assign(PESO_TEORICO.rango(r, { min: ex.min, max: ex.max, paso: pasoEj(ex, { unit: u }), unidad: u, mult: ex.mult, barra: ex.barra }), { unidad: u, ref: r }); };
// Lo que toca mostrar en este ejercicio, o null (ya lo has hecho, es sin peso, lo apagaste o no hay con qué compararlo)
function pesoInicio(ex) {
  if (!ex || ex.sinPeso || esPar(ex.name) || !ajuste('pesoInicio', true) || !sinHistorial(ex)) return null;
  const l = refsInicio(ex); if (!l.length) return null;
  const el = LS.get('gym_teorico', {})[ex.name];
  return rangoInicio(ex, l.find(r => r.ej.name === el) || l[0]);
}
const comoSeAnota = ex => { const c = MOTOR.comoAnotar(ex).corto; return !c ? '' : c === 'por lado' ? ' ' + c : ', ' + c; };
const txtRango = r => r.barraSola ? 'la barra sola, hasta ' + r.hi + ' ' + r.unidad : r.lo + ' a ' + r.hi + ' ' + r.unidad;
const deQuien = r => r.ref.otraMaq ? 'lo que haces en tu otra máquina' : 'tu ' + r.ref.ej.ejercicio;
const NIVEL_INICIO = { alta: 'Es el mismo movimiento con peso libre: suele quedar cerca.', cerca: 'Es casi el mismo movimiento, también con peso libre: suele quedar cerca.',
  media: 'Es el mismo movimiento con otro equipo, y cada máquina pesa distinto: empieza por lo bajo.',
  baja: 'Es un movimiento parecido, no el mismo: tómalo como una idea y empieza por lo bajo.', maq: 'Cada máquina pesa distinto: empieza por lo bajo.' };
const avisoNivel = r => NIVEL_INICIO[r.ref.otraMaq ? 'maq' : r.ref.nivel];
// El recuadro de la tarjeta; en cuanto marcas una serie ya no estorba (de ahí en adelante manda lo que hiciste)
function cajaInicio(ex, st) {
  const r = pesoInicio(ex);
  if (!r || st.sets.some(s => s.ok && s.t !== 'C')) return '';
  return html`<div class="sug ini"><div class="txt"><b>Para empezar: ${txtRango(r)}</b><span>${r.ref.otraMaq ? 'Primera vez en «' + nombreMaq(ex) + '». ' : ''}${comoSeAnota(ex) ? comoSeAnota(ex).replace(/^[, ]+./, c => c.trim().slice(-1).toUpperCase()) + '. ' : ''}Según ${deQuien(r)}. Que te queden 1 o 2 por hacer.</span>${
    r.ref.otraMaq ? html`<span>${avisoNivel(r)}</span>` : html`<button class="lnk" ${on('verInicio', ex.name)}>De dónde sale</button>`}</div><button class="btn" ${on('usarInicio', ex.name)}>Usar ${r.barraSola ? 'la barra' : r.lo}</button></div>`;
}
function usarInicio(name) {
  const st = state[name], r = pesoInicio(exDe(name)); if (!st || !r) return;
  st.sets.forEach(s => { if (s.t === 'T' && !s.ok) s.w = r.lo; });
  hap('tecla'); cambio(name);
  toast('Haz la primera serie y dime cómo terminó: con eso ajusto las demás');
}
function verInicio(name) {
  const ex = exDe(name), r = pesoInicio(ex); if (!r) return;
  const l = refsInicio(ex).slice(0, 8), u = r.ref.ej;
  $('sheet').innerHTML = html`<div class="t2">Peso para empezar</div><div class="muted" style="margin:4px 0 10px">${ex.ejercicio}: ${txtRango(r)}${comoSeAnota(ex)}.</div>` +
    html`<div class="muted" style="margin:0 0 12px">${avisoNivel(r)}${r.ref.viejo ? ' Además, ese no lo haces hace meses: ya va con un poco menos.' : ''}</div>` +
    html`<div class="muted" style="margin:0 0 2px">Calcularlo de:</div><div class="lista ini-de">${l.map(x => { const y = rangoInicio(ex, x), es = x.ej.name === u.name;
      return html`<button class="${es ? 'on' : ''}" aria-pressed="${es ? 'true' : 'false'}" ${on('elegirInicio', name, x.ej.name)}><b>${x.ej.ejercicio}<small>${x.ej.anterior.length ? 'Última: ' + resumenSets(x.ej.anterior) + ' ' + x.ej.unit : 'Mejor: ' + Math.round(x.ej.best || 0) + ' lb'}</small></b><span class="muted">${txtRango(y)}</span></button>`; })}</div>` +
    html`<div class="muted" style="margin:12px 0 0;font-size:12.5px">Compara cuánto levanta la gente en un ejercicio y en el otro (tablas públicas de Strength Level) y lo lleva a tu fuerza. Es una estimación: si la primera serie sale muy fácil o muy pesada, cámbiala.</div>` +
    html`<div class="acts"><button class="btn" ${on('cerrarModal')}>Listo</button></div>`;
  if (!$('modal').classList.contains('show')) abrirModal();
}
function elegirInicio(name, de) {
  const m = LS.get('gym_teorico', {}); m[name] = de; LS.set('gym_teorico', m);
  hap('tecla'); verInicio(name); pintarEntrenar();
}
