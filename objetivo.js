/* ===================== TU OBJETIVO MANDA (v13.2): ritmo de peso, calorías que se ajustan y ejercicios estancados =====================
   Las cuentas están en plan.js (rumbo, tendencia, ajusteKcal, estancados; con pruebas). Aquí: de dónde salen los datos y qué se muestra.
   Sin «Mi configuración inicial» no se sabe tu objetivo: todo queda como antes (progreso.js y NUT.metas). */

/* ----- 1. El ritmo de peso, según lo que buscas ----- */
const rumboDe = peso => { const p = DATA && DATA.perfilPlan; return p && Number(p.peso) > 0 && Number(p.talla) > 0 ? PLAN.rumbo(Object.assign({}, p, { peso: Number(peso) || Number(DATA.ultimoPeso) || Number(p.peso) })) : null; };
// Las metas que pone el plan traen fibra; las que escribes tú, no
const metasDePlan = m => !!(m && Number(m.fib) > 0);
function textoRitmo(pct, r, bajaCint) {
  const lo = r.ideal ? r.ideal[0] : 0, hi = r.ideal ? r.ideal[1] : 0, m = nutCfg().metas, solas = !m || metasDePlan(m);
  const come = mas => solas ? ' Si sigue así, tus calorías se ajustan solas.' : ' Prueba con unas 150 kcal ' + (mas ? 'más' : 'menos') + ' al día.';
  if (r.id === 'cuidado') return ['ok', 'Esto es solo para llevar el registro: no busques subir ni bajar sin tu médico.'];
  if (r.id === 'bajar') {
    if (pct < -1) return ['red', 'Demasiado rápido: así también se va músculo. No bajes la proteína.' + come(true)];
    if (pct < lo) return ['acc', 'Un poco rápido para cuidar el músculo.' + come(true)];
    if (pct <= hi) return ['ok', 'Buen ritmo: bajas grasa sin perder músculo. Sigue igual.'];
    if (bajaCint) return ['ok', 'La báscula casi no se movió, pero tu cintura bajó: cambias grasa por músculo. Sigue igual.'];
    return pct <= 0.1 ? ['acc', 'Vas lento para bajar.' + come(false)] : ['red', 'Subiste esta semana y buscas bajar. Puede ser agua o comida pendiente: revisa cómo sigue.' + come(false)];
  }
  if (r.id === 'subir') {
    if (pct < -0.25) return ['red', 'Estás bajando y buscas ganar músculo: te falta comer.' + come(true)];
    if (pct < lo) return ['acc', 'Casi no subes. Para ganar músculo hace falta comer un poco más.' + come(true)];
    if (pct <= hi) return ['ok', 'Buen ritmo: subes despacio, casi todo músculo. Sigue igual.'];
    return pct <= hi + 0.3 ? ['acc', 'Subes un poco rápido: una parte puede ser grasa.' + come(false)] : ['red', 'Subes demasiado rápido: buena parte será grasa.' + come(false)];
  }
  return pct < lo ? ['acc', 'Estás bajando y tu plan es mantenerte.' + come(true)] : pct > hi ? ['acc', 'Estás subiendo y tu plan es mantenerte.' + come(false)] : ['ok', 'Tu peso está estable, como busca tu plan.'];
}

/* ----- 2. Las calorías se revisan solas cada 2 semanas con tu peso real ----- */
// [{ k: día, v: kg }] de los últimos 30 días (la serie trae "27/12": el año sale de que no puede ser del futuro)
function pesosRecientes() {
  const h = hoy(), a = Number(h.slice(0, 4));
  return ((DATA.resumen && DATA.resumen.serie30) || []).map(x => { const [d, m] = String(x.d).split('/'), k = a + '-' + m + '-' + d; return { k: k > h ? (a - 1) + k.slice(4) : k, v: Number(x.v) }; }).filter(x => x.v > 0);
}
// Lo que de verdad comes: solo los días en que se ve que anotaste casi todo
function kcalReales(meta) {
  let suma = 0, n = 0;
  for (let d = 1; d <= 14; d++) { const l = LS.get('gym_prot_' + sumarDias(hoy(), -d), null); if (!l || !l.length) continue; const t = totalMacros(l); if (!t.sinDatos && t.k >= meta * 0.5) { suma += t.k; n++; } }
  return { dias: n, prom: n ? Math.round(suma / n) : 0 };
}
const conKcal = (m, k) => ({ k: k, c: Math.max(100, Math.round((m.c + (k - m.k) / 4) / 5) * 5), f: m.f, fib: Math.round(k / 1000 * 14) });
const metasDelPlan = peso => { const m = PLAN.metas(Object.assign({}, DATA.perfilPlan, { peso: Number(peso) || Number(DATA.ultimoPeso) || Number(DATA.perfilPlan.peso) })); return { k: m.k, c: m.c, f: m.f, fib: m.fib }; };
let KCAL_VISTO = '';
function revisarCalorias() {
  const h = hoy(), r0 = rumboDe(), c = nutCfg();
  if (KCAL_VISTO === h || !r0 || !metasDePlan(c.metas)) return;
  KCAL_VISTO = h;
  let a = ajuste('kcalPlan', null);
  const delPlan = PLAN.rumbo(Object.assign({}, DATA.perfilPlan, { peso: Number(DATA.perfilPlan.peso) })).id;   // con el peso que tenías al hacerlo
  // Primera vez, o cambiaste tus respuestas: se empieza a contar de nuevo
  if (!a || a.k !== c.metas.k) a = { k: c.metas.k, rev: a ? h : sumarDias(h, -14), desde: a ? h : sumarDias(h, -21), rumbo: delPlan };
  const guardar = () => setAjuste('kcalPlan', a);
  if (difDias(a.rev, h) < 14) return guardar();
  const l = pesosRecientes().filter(x => x.k >= a.desde && difDias(x.k, h) <= 21), t = PLAN.tendencia(l);
  if (!t) return guardar();   // faltan pesajes: se vuelve a ver mañana
  const ult = l.filter(x => difDias(x.k, h) < 7), peso = Math.round((ult.length ? promedioDe(ult.map(x => x.v)) : l[l.length - 1].v) * 10) / 10, r = rumboDe(peso), real = kcalReales(c.metas.k), cs = ((DATA.cuerpo && DATA.cuerpo.serie) || []).filter(x => x.cint !== null && x.cint !== undefined);
  const x = r.id !== a.rumbo && r.id !== 'cuidado' ? { k: metasDelPlan(peso).k, txt: (r.meta ? 'Ya estás en tu peso meta' : 'Cambió lo que toca con tu peso de hoy') + ': ' + PLAN.metas(Object.assign({}, DATA.perfilPlan, { peso: peso })).porque.toLowerCase() + '.' }
    : PLAN.ajusteKcal({ perfil: DATA.perfilPlan, peso: peso, pct: t.pct, k: c.metas.k, kcal: real.prom, dias: real.dias, bajaCintura: cs.length >= 2 && cs[cs.length - 1].cint < cs[cs.length - 2].cint });
  a.rumbo = r.id;
  if (x.k !== c.metas.k) {
    const antes = c.metas; c.metas = conKcal(antes, x.k); guardarNut(c);
    Object.assign(a, { k: x.k, rev: h, desde: h, aviso: { f: h, de: antes.k, a: x.k, txt: x.txt, antes: antes } });
    mandarMetasGym();
  } else { a.rev = sumarDias(h, -7); a.aviso = x.txt ? { f: h, txt: x.txt } : null; }   // sin cambio: se vuelve a ver en una semana
  guardar();
}
function tarjetaKcal() {
  const a = ajuste('kcalPlan', null), v = a && a.aviso;
  if (!v || COMIDA_DIA || difDias(v.f, hoy()) > 7) return '';
  const n = x => x.toLocaleString('es-MX');
  return crudo(html`<div class="card kcal-aj"><div class="t1">${v.a ? 'Ajusté tus calorías: ' + n(v.de) + ' → ' + n(v.a) : 'Tus calorías se quedan igual'}</div><p>${v.txt}</p><div class="acts">${v.a ? html`<button class="btn ghost" ${on('kcalDeAntes')}>Dejar ${n(v.de)}</button>` : ''}<button class="btn" ${on('kcalEnterado')}>Entendido</button></div></div>`);
}
function kcalEnterado() { const a = ajuste('kcalPlan', null); a.aviso = null; setAjuste('kcalPlan', a); hap('tecla'); pintarComida(); }
function kcalDeAntes() {
  const a = ajuste('kcalPlan', null), c = nutCfg(); c.metas = a.aviso.antes; guardarNut(c);
  setAjuste('kcalPlan', { k: c.metas.k, rev: hoy(), desde: hoy(), rumbo: a.rumbo, aviso: null }); mandarMetasGym(); hap('ok'); pintarComida(); toast('Se quedan en ' + c.metas.k.toLocaleString('es-MX') + ' kcal');
}

/* ----- 3. Ejercicios estancados: cuáles y qué hacer con cada uno ----- */
function estancadosHoy() {
  const r = rumboDe();
  return PLAN.estancados(DATA.exercises || [], hoy(), !!r && r.id === 'bajar');
}
// Una sola cosa que cambiar, la más probable primero
function queHacer(ex) {
  const z = zonaDe(ex), n = zonasVivas()[z] || 0, t = metaZona(z), r = rumboDe();
  if (r && r.id === 'bajar') return 'Perdiste fuerza mientras bajas de peso. Quédate con el mismo peso y quita una serie hasta recuperarla.';
  if (n > t.tope) return 'Llevas ' + fmtSer(n) + ' series de ' + z.toLowerCase() + ' en 7 días, más de ' + t.tope + ': quita 2 o 3 para recuperarte.';
  if (n < t.meta * 0.7) return 'Llevas ' + fmtSer(n) + ' series de ' + z.toLowerCase() + ' en 7 días. Acércate a ' + t.meta + '.';
  return ex.min >= 8 ? 'Haz 2 semanas con más peso y 5 a 8 repeticiones; luego regresa a ' + ex.min + '–' + ex.max + '.' : 'Haz 2 semanas con menos peso y 8 a 12 repeticiones; luego regresa a ' + ex.min + '–' + ex.max + '.';
}
function tarjetaEstancados(conCerrar) {
  const e = estancadosHoy().lista;
  if (!e.length || (conCerrar && ajuste('estancaNo', '') === lunesDe(hoy()))) return '';
  const p = DATA.resumen && DATA.resumen.protProm7, falta = p && p < metaProt() * 0.85;
  return crudo(html`<div class="card estanca"><div class="t1">${e.length === 1 ? 'Un ejercicio se estancó' : e.length + ' ejercicios se estancaron'}</div><p>${rumboDe() && rumboDe().id === 'bajar' ? 'Su fuerza bajó en las últimas 3 sesiones.' : e.length === 1 ? 'No mejora desde hace 3 sesiones.' : 'No mejoran desde hace 3 sesiones.'}${
    falta ? html` <b>Empieza por la proteína:</b> comes ${p} g al día y tu meta es ${metaProt()} g.` : ''}</p>${e.slice(0, 5).map(x => html`<div class="est-f"><b>${x.ejercicio}</b><span>${queHacer(exDe(x.name))}</span></div>`)}${
    conCerrar ? html`<div class="acts"><button class="btn ghost" ${on('noEstancados')}>No avisar esta semana</button></div>` : ''}</div>`);
}
function noEstancados() { setAjuste('estancaNo', lunesDe(hoy())); cerrarModal(); pintarEntrenar(); }
function descargaDeProgreso() { empezarDescarga(); pintarTab(); }
