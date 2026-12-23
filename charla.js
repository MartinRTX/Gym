// El chat para preguntas (v13.0): un globo flotante en todas las pestañas que abre una plática con la IA. En cada pregunta va lo que
// tienes en pantalla en ese momento (lo que se ve y lo que sigue más abajo) y tus datos del día, para que puedas decir «¿qué es esto?».
// Solo contesta: no cambia nada de la app. Con hoja contesta tu script (acción "chat"); sin hoja, tu clave (ia.js).
// (Parte de la app: se carga después de ajustes.js; ver el orden en index.html)

/** @type {{ msgs: any[], pensando: boolean, aviso: string, error: string }} */
let CH = null;
let CHARLA_SEQ = 0;
const ICO_CHARLA = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5C4 7.4 7.6 4 12 4s8 3.4 8 7.5S16.4 19 12 19c-1 0-2-.2-2.9-.5L4.5 20l1.2-3.7A7.2 7.2 0 0 1 4 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>';
const ICO_MANDAR = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
const NOMBRE_TAB = { Entrenar: 'Entrenar', Comida: 'Comida', Progreso: 'Progreso', Musculos: 'Músculos', Reloj: 'Reloj' };
const PREGUNTAS_CHARLA = {
  Entrenar: ['¿Qué me toca hoy y por qué?', '¿Cómo hago bien este ejercicio?'],
  Comida: ['¿Qué como para llegar a mi proteína?', '¿Cómo voy hoy?'],
  Progreso: ['¿Voy bien con mi objetivo?', '¿Qué debería mejorar?'],
  Musculos: ['¿Qué músculo tengo más atrasado?', '¿Qué entreno mañana?'],
  Reloj: ['¿Descansé bien para entrenar?', '¿Qué significa mi HRV?']
};

/* ----- Lo que hay en pantalla ----- */
const pantallaCompleta = () => $('modal').classList.contains('show') && $('modal').classList.contains('completa');
function nombrePantalla() {
  if (pantallaCompleta()) { const t = $('sheet').querySelector('.t2'); if (t && t.textContent.trim()) return t.textContent.trim().slice(0, 40); }
  return NOMBRE_TAB[TAB] || TAB;
}
// El texto como se lee, en dos partes: lo que cabe en la pantalla y lo demás. También lo escrito en casillas y lo que solo es dibujo con nombre
function leerPantalla() {
  const raiz = pantallaCompleta() ? $('sheet') : $('v' + TAB), ver = [], resto = [];
  if (!raiz) return { a_la_vista: '', mas_abajo: '' };
  const alto = window.innerHeight, meter = (el, txt) => {
    txt = String(txt || '').replace(/\s+/g, ' ').trim(); if (!txt) return;
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) return;
    const l = r.bottom > 0 && r.top < alto ? ver : resto, y = Math.round(r.top / 14), u = l[l.length - 1];
    if (u && u.y === y) u.t += ' ' + txt; else l.push({ y: y, t: txt });
  };
  const pasar = n => {
    if (n.nodeType === 3) return meter(n.parentElement, n.nodeValue);
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName) || n.hidden || n.classList.contains('hide')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) {
      if (['password', 'file', 'hidden'].includes(n.type)) return;
      const que = n.getAttribute('aria-label') || n.placeholder || '';
      return meter(n, n.type === 'checkbox' ? '[' + (n.checked ? 'activado' : 'apagado') + ']' : (que ? que + ': ' : '') + (n.value || '(vacío)'));
    }
    const nom = n.getAttribute('aria-label') || n.getAttribute('alt');
    if (nom && !n.textContent.trim()) return meter(n, '[' + nom + ']');
    n.childNodes.forEach(pasar);
  };
  pasar(raiz);
  const junta = (l, max) => l.map(x => x.t).join('\n').slice(0, max);
  return { a_la_vista: junta(ver, 4000), mas_abajo: junta(resto, 4500) };
}
function contextoCharla() {
  const parte = fn => { try { return fn(); } catch (e) { return undefined; } }, d = new Date(), p = leerPantalla();
  return { pantalla: { nombre: nombrePantalla(), a_la_vista: p.a_la_vista, mas_abajo: p.mas_abajo },
    datos: {
      ahora: diaCorto(hoy()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()), perfil: parte(perfilIA), memoria: parte(() => DATA.memoria),
      comida_hoy: parte(() => { const l = cargarProt(hoy()) || [], t = totalMacros(l), m = metasHoy(); return { llevo: { proteina: t.p, kcal: t.k, carbos: t.c, grasa: t.f }, metas: { proteina: m.p, kcal: m.k, carbos: m.c, grasa: m.f }, comi: l.map(tDe).slice(0, 30) }; }),
      entreno_hoy: parte(() => ({ toca: DATA.planHoy && DATA.planHoy.nombre, ejercicios: DATA.planHoy && DATA.planHoy.ej, hechos: (sesion().log || []).slice(-15), en_curso: sesionActiva() })),
      peso: parte(() => DATA.ultimoPeso)
    } };
}

/* ----- El globo y la ventana ----- */
function montarCharla() {
  if ($('charlaBtn')) return;
  document.body.insertAdjacentHTML('beforeend', html`<button class="charla-btn" id="charlaBtn" ${on('abrirCharla')} aria-label="Preguntar a la IA">${crudo(ICO_CHARLA)}</button>` +
    html`<div class="charla" id="charla" ${on('fondoCharla', EVENTO)}><section class="charla-hoja" role="dialog" aria-modal="true" aria-label="Preguntas" id="charlaHoja"></section></div>`);
  CH = { msgs: LS.get('gym_charla', []), pensando: false, aviso: '', error: '' };
  moverGlobo(); acomodarGlobo();
  // El globo se sube cuando abajo hay algo fijo (el botón de la rutina, el descanso): nunca lo tapa
  let pend = 0;
  const luego = () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; acomodarGlobo(); }); };
  const ojo = new MutationObserver(luego);
  ojo.observe(document.body, { attributes: true, attributeFilter: ['data-tab', 'data-dia', 'class'] });
  ojo.observe($('rest'), { attributes: true, childList: true }); ojo.observe($('vEntrenar'), { childList: true }); ojo.observe($('modal'), { attributes: true });
  window.addEventListener('resize', luego);
}
function acomodarGlobo() {
  const b = $('charlaBtn'); if (!b) return;
  const alto = window.innerHeight, pos = LS.get('gym_charla_pos', {}), completa = pantallaCompleta();
  let techo = alto;
  if (!completa) [$('nav'), $('rest'), TAB === 'Entrenar' && document.querySelector('#vEntrenar .dia-pie')].forEach(x => { if (!x) return; const r = x.getBoundingClientRect(); if (r.height && r.top > alto * .4) techo = Math.min(techo, r.top); });
  const libre = alto - techo + (completa ? 24 : 14);
  b.style.bottom = Math.max(libre, Math.min(alto - 140, libre + (Number(pos.sube) || 0))) + 'px';
  b.classList.toggle('izq', pos.lado === 'izq'); b.classList.toggle('arriba', completa);
}
// Se puede arrastrar si estorba: se pega al lado donde lo sueltes y ahí se queda
function moverGlobo() {
  const b = $('charlaBtn'); let ini = null, movio = false;
  b.addEventListener('pointerdown', e => { ini = { x: e.clientX, y: e.clientY, r: b.getBoundingClientRect() }; movio = false; try { b.setPointerCapture(e.pointerId); } catch (x) { /* el mouse se puede salir del globo */ } });
  b.addEventListener('pointermove', e => {
    if (!ini) return;
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
    if (!movio && Math.hypot(dx, dy) < 8) return;
    if (!movio) { movio = true; b.classList.add('mueve'); }
    b.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  });
  const fin = () => {
    if (!ini) return;
    if (movio) {
      const r = b.getBoundingClientRect(); b.classList.remove('mueve'); b.style.transform = '';
      LS.set('gym_charla_pos', { lado: r.left + r.width / 2 < window.innerWidth / 2 ? 'izq' : 'der', sube: 0 }); acomodarGlobo();
      const base = b.getBoundingClientRect(); LS.set('gym_charla_pos', { lado: b.classList.contains('izq') ? 'izq' : 'der', sube: Math.max(0, Math.round(base.top - r.top)) }); acomodarGlobo();
    }
    ini = null;
  };
  b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin);
  b.addEventListener('click', e => { if (movio) { e.stopPropagation(); e.preventDefault(); movio = false; } }, true);
}
function abrirCharla() {
  if (!CH) return;
  $('charla').classList.add('show'); document.documentElement.classList.add('concharla'); hap('tecla');
  pintarCharla();
}
function cerrarCharla() { $('charla').classList.remove('show'); document.documentElement.classList.remove('concharla'); }
function fondoCharla(e) { if (e && e.target === $('charla')) cerrarCharla(); }
// **negritas** y listas con guion: lo único con formato; lo demás es texto tal cual
function textoCharla(t) {
  const linea = s => String(s).split(/\*\*(.+?)\*\*/g).map((x, i) => i % 2 ? html`<b>${x}</b>` : html`${x}`), out = [];
  let lista = null;
  String(t).split('\n').map(x => x.trim()).forEach(l => {
    const m = /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(l);
    if (m) { if (!lista) out.push(lista = []); lista.push(html`<li>${linea(m[1])}</li>`); return; }
    lista = null; if (l) out.push(html`<p>${linea(l.replace(/^#+\s*/, ''))}</p>`);
  });
  return out.map(x => Array.isArray(x) ? html`<ul>${x}</ul>` : x);
}
function pintarCharla() {
  const h = $('charlaHoja'), t0 = $('charlaTxt'), escrito = t0 ? t0.value : '', foco = t0 && document.activeElement === t0, lista = !!(DATA && DATA.ia);
  const sug = ['Explícame esta pantalla'].concat(PREGUNTAS_CHARLA[TAB] || []);
  h.innerHTML = html`<header><div><b>Pregúntame</b><small>Estoy viendo: ${nombrePantalla()}</small></div>${CH.msgs.length ? html`<button class="link" ${on('borrarCharla')}>Borrar</button>` : ''}<button class="cerrar" ${on('cerrarCharla')} aria-label="Cerrar">✕</button></header>` +
    html`<div class="charla-msgs" id="charlaMsgs" aria-live="polite">${CH.msgs.length ? '' : html`<div class="charla-hola"><b>¿Qué quieres saber?</b><p>Veo lo que tienes en la pantalla y tus datos de hoy. Pregunta lo que sea de tu entrenamiento, tu comida o de la app.</p></div>`}${
      CH.msgs.map(m => crudo(html`<div class="msj ${m.rol === 'yo' ? 'mia' : 'resp'}">${m.rol === 'yo' ? m.texto : textoCharla(m.texto)}</div>`))}${
      CH.pensando ? html`<div class="msj resp piensa" role="status"><span class="puntos"><i></i><i></i><i></i></span>${CH.aviso}</div>` : ''}${
      CH.error ? html`<div class="msj resp mal" role="alert"><p>${CH.error}.</p><button class="link" ${on('reintentarCharla')}>Intentar otra vez</button></div>` : ''}</div>` +
    (!lista ? html`<div class="charla-sin"><p>${DATA && DATA.local ? 'Para contestarte necesito que conectes la IA con tu clave.' : 'La IA no está activada en tu hoja.'}</p>${DATA && DATA.local ? html`<button class="btn block" ${on('conectarCharla')}>Conectar la IA</button>` : ''}</div>`
      : html`${CH.msgs.length || CH.pensando ? '' : html`<div class="charla-sug">${sug.map(x => html`<button ${on('preguntarCharla', x)}>${x}</button>`)}</div>`}` +
        html`<div class="charla-pie"><textarea id="charlaTxt" rows="1" maxlength="1000" placeholder="Escribe tu pregunta" aria-label="Tu pregunta" ${ev('input', 'crecerCharla', EL)}></textarea>` +
        html`<button class="charla-ok" ${on('mandarCharla')} aria-label="Enviar"${CH.pensando ? ' disabled' : ''}>${crudo(ICO_MANDAR)}</button></div>`);
  const t = $('charlaTxt');
  if (t) {
    t.value = escrito; crecerCharla(t); if (foco) t.focus();
    t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); mandarCharla(); } });
  }
  const m = $('charlaMsgs'); m.scrollTop = m.scrollHeight;
}
function crecerCharla(t) { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; }
function conectarCharla() { cerrarCharla(); abrirIA(false); }
function mandarCharla() { const t = $('charlaTxt'), v = t ? t.value.trim() : ''; if (!v || CH.pensando) return; t.value = ''; preguntarCharla(v); }
function guardarCharla() { CH.msgs = CH.msgs.slice(-40); LS.set('gym_charla', CH.msgs); }
function borrarCharla() {
  const antes = CH.msgs; CHARLA_SEQ++; CH.msgs = []; CH.pensando = false; CH.error = ''; guardarCharla(); pintarCharla();
  toast('Plática borrada', '', { txt: 'Deshacer', fn: () => { CH.msgs = antes.concat(CH.msgs); guardarCharla(); pintarCharla(); } });
}
function preguntarCharla(texto) {
  if (CH.pensando) return;
  CH.msgs.push({ rol: 'yo', texto: String(texto).slice(0, 1000) }); guardarCharla(); hap('tecla');
  responderCharla();
}
function reintentarCharla() { if (!CH.pensando) responderCharla(); }
async function responderCharla() {
  const id = ++CHARLA_SEQ, sigue = () => id === CHARLA_SEQ;
  CH.pensando = true; CH.error = ''; CH.aviso = ''; pintarCharla();
  // El script llama "coach" a quien contesta
  const hist = CH.msgs.slice(-10).map(m => ({ rol: m.rol === 'yo' ? 'yo' : 'coach', texto: m.texto })), ctx = contextoCharla();
  try {
    const r = await insistirIA(() => conLimite(apiPost('chat', [hist, ctx], undefined, 90000), 90000), { sigue: sigue, esperas: [1500, 5000],
      avisar: x => { const a = x.fase === 'espera' ? x.porque + '. Lo intento otra vez' : x.fase === 'sinred' ? 'Sin señal: contesto en cuanto regrese' : ''; if (sigue() && a !== CH.aviso) { CH.aviso = a; pintarCharla(); } } });
    if (!sigue()) return;
    const t = String(r && r.texto || '').trim();
    if (!t) throw new Error('La IA no contestó');
    CH.msgs.push({ rol: 'ia', texto: t }); guardarCharla();
  } catch (e) {
    if (!sigue()) return;
    CH.error = porqueIA(e); registrarError('Chat: ' + String(e && e.message || e).slice(0, 160), 'responderCharla');
  }
  CH.pensando = false; CH.aviso = '';
  if ($('charla').classList.contains('show')) pintarCharla(); else toast(CH.error ? 'No pude contestarte' : 'Ya contesté tu pregunta', '', { txt: 'Ver', fn: abrirCharla });
}
