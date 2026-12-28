/* ===================== COMIDA (3 de 3): cámara, etiqueta y producto nuevo =====================
   Etiqueta nutricional (Gemini lee la tabla; aquí se hacen las cuentas), foto de la comida o el tupper (Gemini estima),
   código de barras, escribir la etiqueta a mano y "Revisa el producto". Va después de comida-buscar.js (index.html). */

/* ----- Cámara: una foto de lo que sea (comida, tupper o tabla nutrimental: la IA ve cuál es), código de barras o a mano ----- */
let FOTO = null;
const ICO_GAL = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 3.5 3 3.5-4 4.5 5"/></svg>';
const ICO_BARRAS = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6v12M8 6v12M11 6v12M15 6v12M20 6v12"/></svg>';
const ICO_LAPIZ = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/></svg>';
// Con tu script de antes de la 8.2 no hay "ve cuál es": se manda como comida. Para una receta siempre es una etiqueta
const tipoDeFoto = () => paraReceta() ? 'etiqueta' : scriptEtiqueta() ? 'nota' : 'tupper';
function abrirCamara(tipo, aviso) {
  FOTO = { tipo: tipo || null };
  if (tipo) return pedirFoto(tipo);
  const op = (ico, t, s, accion) => html`<button ${accion}><i>${crudo(ico)}</i><b>${t}</b><small>${s}</small></button>`;
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Foto o código</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    (aviso ? html`<div class="tip acc" role="alert" style="margin:10px 0 0">${aviso}</div>` : '') +
    (paraReceta() ? '' : html`<label class="nv-campo"><span>¿Qué es? (opcional)</span><input id="fotoDesc" class="campo" maxlength="200" placeholder="Ej. guisado de res con papa, medio plato"><small class="nv-que">Con una pista, la IA busca solo entre eso.</small></label>`) +
    html`<div class="camopts cm-cam">` +
    op(ICO_CAM, 'Tomar foto', paraReceta() ? 'De la tabla nutrimental de tu producto' : 'De tu plato, un tupper o la tabla de un empaque', on('fotoLibre', false)) +
    op(ICO_GAL, 'Elegir de la galería', 'Una foto o captura que ya tienes', on('fotoLibre', true)) +
    op(ICO_BARRAS, 'Código de barras', 'Busca el producto en Open Food Facts', on('pedirFoto', 'codigo')) +
    op(ICO_LAPIZ, 'Escribir los datos', 'Los números de la etiqueta, a mano', on('etiquetaAMano')) + html`</div>` +
    html`<div class="row" style="gap:8px;margin-top:12px"><input id="codManual" class="campo" style="margin:0;flex:1" inputmode="numeric" placeholder="O escribe el número del código">` +
    html`<button class="btn" ${on('codigoManual')}>Buscar</button></div>`;
  if (!$('modal').classList.contains('show')) abrirModal();
}
function fotoLibre(galeria) { const t = (($('fotoDesc') || {}).value || '').trim(); pedirFoto(tipoDeFoto(), galeria); if (FOTO && t) FOTO.nota = t; }
function pedirFoto(tipo, galeria) {
  FOTO = { tipo: tipo };
  if (tipo !== 'codigo') {
    const falta = (tipo === 'nota' || tipo === 'otraEtiqueta') && !scriptEtiqueta() ? 'Actualiza tu script a la 8.2 para mandar la foto con nota.'
      : !scriptNut() ? 'Actualiza tu script a la 7.7 para leer fotos con la IA.'
      : !DATA.ia ? (DATA.local ? 'Para leer fotos conecta la IA en Ajustes, Inteligencia artificial.' : 'La IA no está activada en tu hoja.') : '';
    if (falta) return abrirCamara(null, falta);
  }
  let inp = $('fotoNut');
  if (!inp) {
    inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'fotoNut'; inp.style.display = 'none';
    inp.addEventListener('change', () => { const fs = Array.from(inp.files || []).slice(0, 3); inp.value = ''; LS.del('gym_foto_espera'); if (fs.length) procesarFotoNut(fs); });
    inp.addEventListener('cancel', () => LS.del('gym_foto_espera'));
    document.body.appendChild(inp);
  }
  // Con "capture" el celular abre la cámara directo; sin él, deja elegir de la galería (hasta 3 fotos del mismo empaque)
  if (galeria) inp.removeAttribute('capture'); else inp.setAttribute('capture', 'environment');
  inp.multiple = !!galeria && (tipo === 'nota' || tipo === 'otraEtiqueta');
  // Con poca memoria Android cierra la app mientras la cámara está abierta y la foto no llega: al volver a abrir se avisa (fotoAlAbrir)
  LS.set('gym_foto_espera', { t: Date.now(), tipo: tipo });
  inp.click();
}
// Con una cámara abierta o una foto leyéndose no se recarga la app para actualizarse (se perdía la foto y no se sabía por qué)
let CAMARA_T = 0;
document.addEventListener('click', e => { const t = /** @type {any} */ (e.target); if (t && t.type === 'file') CAMARA_T = Date.now(); }, true);
['change', 'cancel'].forEach(k => document.addEventListener(k, e => { const t = /** @type {any} */ (e.target); if (t && t.type === 'file') CAMARA_T = 0; }, true));
const fotoOcupada = () => Date.now() - CAMARA_T < 5 * 60e3 || leyendoFT();
const leyendoFT = () => !!FT && !['error', 'perdida', 'lista'].includes(FT.fase);
// La foto se achica (1280 px, JPEG) antes de mandarla: sube rápido aun con poca señal
function achicarFoto(file, max) {
  return new Promise((ok, no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, (max || 1280) / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      ok({ b64: cv.toDataURL('image/jpeg', 0.82).split(',')[1], cv: cv });
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('No pude abrir la foto')); };
    img.src = url;
  });
}
function cargandoFoto(txt) {
  $('sheet').innerHTML = html`<div class="t2">${txt}</div><div class="esq" style="position:relative;height:120px;margin-top:12px;border-radius:16px"><div class="brillo"></div><span>Un momento…</span></div>`;
  if (!$('modal').classList.contains('show')) abrirModal();
}
async function codigoDeFoto(file) {
  cargandoFoto('Leyendo el código…');
  let code = null;
  try {
    const f = await achicarFoto(file, 1600);
    if ('BarcodeDetector' in window) { const d = await new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }).detect(f.cv); code = d[0] && d[0].rawValue; }
  } catch (e) { /* no se pudo abrir o leer: se pide el número */ }
  if (!code) return abrirCamara(null, 'No pude leer el código en esa foto. Escribe aquí abajo el número que viene junto a las barras.');
  const a = await productoPorCodigo(code);
  if (a) confirmarProducto(a, a.avisos || []); else abrirCamara(null, 'Ese producto no está en Open Food Facts. Tómale foto a su tabla nutrimental.');
}

/* ----- La foto que se está leyendo (FT) -----
   Desde que la tomas hasta que sale el resultado siempre se ve en qué va: preparándola, leyéndola (con segundos), esperando
   porque la IA está saturada, sin señal, o qué falló y qué hacer. La foto se guarda en el celular hasta que haya resultado:
   si algo falla (o se cierra la app) se vuelve a intentar sin tomarla otra vez.
   FT = { tipo, fotos: [b64], mini, nota, antes, desdeIA, fase: 'preparando'|'leyendo'|'espera'|'sinred'|'error'|'perdida'|'lista', intento, de, porque, desde, error } */
/** @type {any} */
let FT = null;
let FOTO_SEQ = 0;
const FOTO_GUARDADA = '@foto-comida';   // su lugar en IndexedDB (aparte de las fotos de tus máquinas)
function guardarFT(F) { if (window.indexedDB) IDB.poner(FOTO_GUARDADA, { ts: Date.now(), tipo: F.tipo, fotos: F.fotos, mini: F.mini, nota: F.nota, para: F.para || null, desdeIA: F.desdeIA }).catch(() => {}); }
function olvidarFT() { FT = null; FOTO_SEQ++; if (window.indexedDB) IDB.quitar(FOTO_GUARDADA).catch(() => {}); }
// Al abrir la app: una foto que se quedó sin leer, o una que se perdió porque Android cerró la app con la cámara abierta
function fotoAlAbrir(guardada) {
  const espera = LS.get('gym_foto_espera', null); LS.del('gym_foto_espera');
  if (guardada && guardada.fotos && guardada.fotos.length && Date.now() - guardada.ts < 12 * 3600e3) FT = Object.assign({}, guardada, { fase: 'error', error: 'La app se cerró antes de terminar de leerla' });
  else {
    if (guardada) olvidarFT();
    if (!espera || Date.now() - espera.t > 10 * 60e3 || espera.tipo === 'codigo') return;
    FT = { tipo: espera.tipo, fotos: [], fase: 'perdida', error: 'Tu celular cerró la app mientras estaba abierta la cámara y la foto no llegó' };
  }
  if (DATA) { if (TAB === 'Entrenar' && !sesionActiva()) verTab('Comida'); else if (TAB === 'Comida') pintarComida(); }
}
function miniatura(cv) {
  const s = Math.min(1, 480 / Math.max(cv.width, cv.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(cv.width * s)); c.height = Math.max(1, Math.round(cv.height * s));
  c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}
async function procesarFotoNut(files) {
  const de = FOTO || { tipo: tipoDeFoto() }, todas = Array.isArray(files) ? files : [files];
  if (de.tipo === 'codigo') return codigoDeFoto(todas[0]);
  const F = FT = { tipo: de.tipo, fotos: [], mini: '', nota: de.nota || '', para: de.para || null, desdeIA: de.desdeIA !== false, fase: 'preparando', desde: Date.now(), intento: 1, de: 1, porque: '', error: '', sinFoto: false };
  pintarFT(true);
  try {
    // Otra foto de la misma etiqueta: se manda junto con las anteriores
    const l = de.tipo === 'otraEtiqueta' && de.antes ? de.antes.slice() : [];
    for (const x of todas) { const f = await achicarFoto(x, 1280); l.push(f.b64); F.mini = miniatura(f.cv); }
    F.fotos = l.slice(-3);
  } catch (e) {
    if (FT !== F) return;
    F.fase = 'error'; F.error = 'No pude abrir esa foto. Puede venir en un formato que tu celular no abre aquí: tómala con el botón de la cámara'; F.sinFoto = true;
    return pintarFT();
  }
  if (FT !== F) return;
  guardarFT(F); leerFT();
}
function consultaFT(F) {
  const ctx = { meta: metaProt(), llevas: protTotal() }, varias = F.fotos.length > 1 ? F.fotos : F.fotos[0];
  if (F.tipo === 'nota') return ['fotoIA', [varias, 'image/jpeg', { nota: F.nota, contexto: ctx }]];
  if (F.tipo === 'otraEtiqueta') return ['etiquetaIA', [varias, 'image/jpeg', { nota: F.nota, contexto: ctx }]];
  if (F.tipo === 'etiqueta') return ['etiquetaIA', [F.fotos[0], 'image/jpeg'].concat(scriptEtiqueta() ? /** @type {any} */ ([{}]) : [])];
  return ['fotoComidaIA', [F.fotos[0], 'image/jpeg', ctx].concat(F.nota ? /** @type {any} */ ([F.nota]) : [])];
}
let LIMITE_FOTO = 90000;
async function leerFT() {
  const F = FT; if (!F || !F.fotos.length) return;
  const id = ++FOTO_SEQ, sigue = () => FT === F && FOTO_SEQ === id;
  F.error = ''; F.sinFoto = false; F.desde = Date.now();
  const [accion, args] = consultaFT(F);
  try {
    const r = await insistirIA(() => conLimite(apiPost(accion, args, undefined, LIMITE_FOTO), LIMITE_FOTO), { sigue: sigue,
      avisar: x => { if (sigue()) { Object.assign(F, x); if (x.fase === 'espera') F.hasta = Date.now() + x.ms; pintarFT(); } } });
    if (sigue()) resultadoFT(F, r);
  } catch (e) {
    if (!sigue() || e.cancelado) return;
    F.fase = 'error'; F.error = porqueIA(e); F.temporal = esPasajero(e) || !!e.sinRed;
    registrarError('Foto de comida: ' + String(e.message || e).slice(0, 200), 'leerFT ' + accion);
    pintarFT(); hap('error');
    if (!viendoFT()) toast('No se pudo leer tu foto', '', { txt: 'Ver', fn: verFT });
  }
}
// Con el resultado: la etiqueta abre su vista previa; la comida sale en Comida para revisarla. Vacío nunca pasa callado
function resultadoFT(F, r) {
  const etiqueta = r && (r.tipo === 'etiqueta' || (F.tipo !== 'nota' && F.tipo !== 'tupper' && r.es_etiqueta !== false && !r.items));
  const mal = t => { F.fase = 'error'; F.error = t; F.temporal = false; pintarFT(); if (!viendoFT()) toast('No se pudo leer tu foto', '', { txt: 'Ver', fn: verFT }); };
  if (etiqueta) {
    if (F.tipo === 'etiqueta' && !scriptEtiqueta()) {
      const e = NUT.normalizarEtiqueta(Object.assign({}, r, { src: 'etiqueta' }));
      if (e.error) return mal(e.error + '. Tómala de frente y con buena luz');
      if (r.code) e.al.code = String(r.code);
      olvidarFT(); pintarTab(); hap('ok'); return confirmarProducto(e.al, e.avisos.concat(r.avisos || []), r);
    }
    const e = NUT.leerEtiqueta(Object.assign({}, r, { src: 'etiqueta' }));
    if (e.error) return mal(e.error + '. Tómala de frente y con buena luz');
    const fotos = F.fotos, nota = F.nota, desdeIA = F.tipo !== 'etiqueta' && F.desdeIA;
    const ver = () => { olvidarFT(); pintarTab(); abrirEtiqueta(r, desdeIA, fotos, nota); };
    hap('ok');
    if (viendoFT()) return ver();
    // Andas en otra cosa: no se te abre encima; se queda en Comida hasta que la revises
    F.fase = 'lista'; F.ver = ver; F.nombre = e.al.n; pintarFT();
    return toast('Ya leí tu etiqueta', '', { txt: 'Ver', fn: verEtiquetaFT });
  }
  if (r && r.items && r.items.length) {
    const viendo = viendoFT(), ver = () => { cerrarModal(); if (TAB !== 'Comida') verTab('Comida'); else pintarComida(); setTimeout(() => { const c = document.querySelector('.iacard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); };
    COMIDA_IA = { texto: F.nota || '', para: F.para || null, items: r.items.map(x => Object.assign(x, { on: true })), consejo: r.consejo, deFoto: true, fotos: F.fotos, mini: F.mini, seguro: r.seguro || '', duda: r.duda || '' }; COMIDA_SEQ++;
    olvidarFT(); hap('ok');
    if (viendo) return ver();
    if (TAB === 'Comida') pintarComida();
    return toast('Tu foto ya está lista', '', { txt: 'Ver', fn: ver });
  }
  mal(F.tipo === 'nota' || F.tipo === 'tupper' ? 'No reconocí comida en la foto. Tómala desde arriba, completa y con luz' : 'No vi la tabla nutrimental en la foto. Tómala de frente y con luz');
}
const viendoFT = () => $('modal').classList.contains('show') ? !!$('ftHoja') : TAB === 'Comida';
function textoFT(F) {
  return F.fase === 'preparando' ? 'Preparando la foto' : F.fase === 'sinred' ? 'Sin señal: la mando en cuanto regrese el internet'
    : F.fase === 'espera' ? F.porque + '. Lo intento otra vez en un momento'
    : F.intento > 1 ? 'Leyendo tu foto otra vez' : 'La IA está viendo tu foto';
}
// Lo que se ve de la foto: la misma pieza en la ventana y en la pantalla de Comida
function cuerpoFT(F) {
  if (F.fase === 'lista') return html`<div class="ft-tx"><b>Ya leí la etiqueta</b><p>${F.nombre}. Revísala y di cuánto comiste.</p></div><div class="acts"><button class="btn" ${on('verEtiquetaFT')}>Revisar</button></div>`;
  if (F.fase === 'error' || F.fase === 'perdida') {
    const nueva = html`<button class="btn${F.fase === 'perdida' || F.sinFoto ? '' : ' ghost'}" ${on('otraFT', false)}>Tomar otra</button>`, gal = html`<button class="btn ghost" ${on('otraFT', true)}>De la galería</button>`;
    return html`<div class="ft-tx" role="alert"><b>${F.fase === 'perdida' ? 'La foto se perdió' : 'No se pudo leer la foto'}</b><p>${F.error}.${F.fase === 'perdida' || F.sinFoto ? '' : F.temporal ? ' La foto sigue aquí: inténtalo otra vez en un momento.' : ' La foto sigue aquí.'}</p></div>` +
      html`<div class="acts">${F.fotos.length ? html`<button class="btn" ${on('leerFT')}>Intentar otra vez</button>` : ''}${nueva}${F.fotos.length ? '' : gal}</div>` +
      html`<div class="ft-mas"><button class="link" ${on('escribirFT')}>Mejor lo escribo</button><button class="link" ${on('descartarFT')}>Descartar</button></div>`;
  }
  return html`<div class="ft-tx" role="status"><b>${textoFT(F)}</b><p><span class="num" id="ftSeg">${segundosFT(F)}</span>${F.de > 1 && F.intento > 1 ? ' · intento ' + F.intento + ' de ' + F.de : ''}</p></div><div class="ft-barra${F.fase === 'leyendo' ? '' : ' quieta'}"><i></i></div>`;
}
const segundosFT = F => F.fase === 'espera' ? 'en ' + Math.max(0, Math.ceil((F.hasta - Date.now()) / 1000)) + ' s' : Math.round((Date.now() - F.desde) / 1000) + ' s';
function tarjetaFT() {
  const F = FT; if (!F) return '';
  return html`<div class="card ft" id="ftCard">${F.mini ? html`<img class="ft-img" src="${F.mini}" alt="Tu foto">` : ''}<div class="ft-c">${crudo(String(cuerpoFT(F)))}</div></div>`;
}
let FT_T = null;
function pintarFT(abrir) {
  const F = FT; if (!F) return;
  const hoja = $('ftHoja') && $('modal').classList.contains('show');
  if (abrir || hoja) {
    const falla = !leyendoFT();
    $('sheet').innerHTML = html`<div id="ftHoja"><div class="row between"><div class="t2">Tu foto</div><button class="cerrar" ${on('cerrarFT')} aria-label="Cerrar">✕</button></div>` +
      (F.mini ? html`<img class="ft-grande" src="${F.mini}" alt="Tu foto">` : html`<div class="ft-grande vacia"></div>`) + cuerpoFT(F) +
      (falla ? '' : html`<div class="ft-mas"><span class="muted">Puedes cerrar esta ventana: sigo leyéndola y te aviso.</span><button class="link" ${on('descartarFT')}>Cancelar</button></div>`) + html`</div>`;
    if (!hoja) abrirModal();
  }
  if (TAB === 'Comida' && !hoja && !abrir) repintarComidaIA();
  clearInterval(FT_T);
  if (leyendoFT()) FT_T = setInterval(() => { if (FT !== F) return clearInterval(FT_T); document.querySelectorAll('#ftSeg').forEach(el => { el.textContent = segundosFT(F); }); }, 1000);
}
function verEtiquetaFT() { if (FT && FT.ver) FT.ver(); }
function verFT() { if (FT) pintarFT(true); }
function cerrarFT() { cerrarModal(); if (TAB === 'Comida') pintarComida(); }
function descartarFT() { olvidarFT(); cerrarFT(); }
function otraFT(galeria) { const F = FT, tipo = F && F.tipo || tipoDeFoto(); pedirFoto(tipo, galeria); if (F && FOTO) { FOTO.nota = F.nota; FOTO.para = F.para; } }
function escribirFT() {
  olvidarFT(); cerrarModal(); if (TAB !== 'Comida') verTab('Comida'); else pintarComida();
  setTimeout(() => { const t = $('iaComida'); if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); } }, 80);
}
// El resultado no cuadra: la misma foto con lo que tú sabes ("es pechuga y me comí la mitad"). Tu dato manda
function corregirFoto() {
  const c = COMIDA_IA, n = (($('ftNota') || {}).value || '').trim();
  if (!c || !c.fotos) return;
  if (!n) return toast('Escribe qué hay que corregir');
  FT = { tipo: scriptEtiqueta() ? 'nota' : 'tupper', fotos: c.fotos, mini: c.mini, nota: [c.texto, n].filter(Boolean).join('. ').slice(0, 300), para: c.para || null, desdeIA: true, fase: 'leyendo', desde: Date.now(), intento: 1, de: 1 };
  COMIDA_IA = { texto: FT.nota, para: FT.para }; guardarFT(FT); pintarFT(true); leerFT();
}
async function codigoManual() {
  const v = ($('codManual') || {}).value;
  cargandoFoto('Buscando el código…');
  const a = await productoPorCodigo(v);
  if (a) confirmarProducto(a, a.avisos || []); else abrirCamara(null, 'Ese producto no está en Open Food Facts. Tómale foto a su tabla nutrimental.');
}

/* ----- Etiqueta + lo que dijiste (script 8.2). La IA solo copió la tabla y tu nota; aquí se hacen las cuentas.
   Revisas, cambias la cantidad (g/ml, piezas, porciones o parte del envase) y los macros se recalculan al instante.
   Si ya tienes ese producto, se actualiza en vez de duplicarse. ----- */
let ETQ = null;
const scriptEtiqueta = () => !!(DATA && DATA.scriptVersion && versionNum(DATA.scriptVersion) >= versionNum('8.2'));
function abrirEtiqueta(r, desdeIA, fotos, nota) {
  const e = NUT.leerEtiqueta(Object.assign({}, r, { src: 'etiqueta' }));
  if (e.error) return abrirCamara(null, e.error + '. Tómala de frente y con buena luz.');
  if (r.code) e.al.code = String(r.code);
  const c = NUT.gramosDeConsumo(r.consumo, e.info);
  const prev = nutCfg().productos.find(x => NUT.mismoProducto(e.al, x));
  // Solo leche o proteína EN POLVO se proponen para el licuado (una barra o un yogurt "con proteína" no)
  if (!e.al.rol) e.al.rol = /^leche|\bmilk\b/i.test(e.al.n) ? 'leche' : /whey|isolat|en polvo|\bpolvo\b/i.test(e.al.n) || e.al.p > 60 ? 'proteina' : '';
  ETQ = { al: e.al, info: e.info, avisos: e.avisos.concat(r.avisos || []), modo: c.modo, valor: c.valor, falta: c.falta || null,
          prev: prev ? prev.id : null, actualizar: !!prev, desdeIA: !!desdeIA, fotos: fotos || [], nota: nota || '' };
  pintarEtiqueta();
  if (!$('modal').classList.contains('show')) abrirModal();
}
const etqGramos = () => NUT.gramosDe(ETQ.modo, ETQ.valor, ETQ.info);
const ETQ_UNIDAD = { piezas: 'piezas', porciones: 'porciones', envase: 'del envase' };
const ETQ_PASO = { g: 5, piezas: 1, porciones: 0.5, envase: 0.25 };
function etqTotalHtml() {
  const g = etqGramos(), u = ETQ.info.u;
  if (g === null || !(g > 0)) return html`<span class="muted">${g === null ? 'Falta saber cuánto trae el envase (arriba)' : 'Pon cuánto comiste'}</span>`;
  const m = NUT.macros(ETQ.al, g);
  return html`<b class="num">${NUT.r1(m.p)} g</b> proteína<span>${NUT.r1(g)} ${u} · ${fmtM(m, true)}</span>`;
}
function pintarEtiqueta() {
  const E = ETQ, a = E.al, i = E.info, u = i.u, prev = E.prev && nutCfg().productos.find(x => x.id === E.prev);
  const decl = (i.declarada === 'porcion' ? 'La tabla venía por porción' + (i.porcionG ? ' (' + i.porcionG + ' ' + u + ')' : '') + ': ya la pasé a 100 ' + u + '.'
    : i.declarada === 'ambas' ? 'La tabla traía por 100 ' + u + ' y por porción' + (i.porcionG ? ' (' + i.porcionG + ' ' + u + ')' : '') + '.' : 'La tabla venía por 100 ' + u + '.') +
    (i.pieza ? ' 1 porción = ' + i.piezas + ' piezas, así que 1 pieza = ' + i.pieza + ' ' + u + '.' : '') +
    (i.envase ? ' Envase: ' + i.envase + ' ' + u + ({ neto: ' (contenido neto)', porciones: ' (porciones por envase × porción)', columna: ' (columna "por envase")', kcal: ' (sacado de la columna "por envase")', mano: ' (lo pusiste tú)' }[i.envaseDe] || '') + '.' : '');
  const modos = [['g', u], ['piezas', 'Piezas'], ['porciones', 'Porciones'], ['envase', 'Del envase']].filter(m => m[0] !== 'piezas' || i.pieza).filter(m => m[0] !== 'porciones' || i.porcionG);
  const campo = (k, nom) => html`<label class="pc"><span>${nom}</span><input class="num" inputmode="decimal" value="${a[k] === null || a[k] === undefined ? '' : a[k]}" ${ev('change', 'etqNumero', k, VALOR)}></label>`;
  const g = etqGramos();
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Revisa antes de agregar</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    (E.avisos.length ? html`<div class="tip acc" style="margin:8px 0">${E.avisos.map((x, k) => html`${k ? html`<br>` : ''}${x}`)}</div>` : '') +
    (E.falta === 'pieza' ? html`<div class="tip acc" style="margin:8px 0">La tabla no dice cuántas piezas son una porción: pon los gramos o las porciones.</div>` : '') +
    html`<input class="campo" value="${a.n}" ${ev('change', 'etqTexto', 'n', VALOR)} aria-label="Nombre">` +
    html`<input class="campo" value="${a.marca || ''}" placeholder="Marca" ${ev('change', 'etqTexto', 'marca', VALOR)} aria-label="Marca">` +
    html`<div class="muted etqdecl">${decl}</div>` +
    (E.fotos.length && E.fotos.length < 3 ? html`<button class="link" style="margin:0 2px 6px" ${on('otraFotoEtiqueta')}>Agregar otra foto de la misma etiqueta (${E.fotos.length} de 3)</button>` : '') +
    (prev ? html`<div class="tpaso">Ya tienes «${prev.n}» en tus productos</div><div class="tchips">` +
      html`<button class="tch${E.actualizar ? ' on' : ''}" ${on('etqActualizar', true)}>Actualizar el que tengo</button>` +
      html`<button class="tch${!E.actualizar ? ' on' : ''}" ${on('etqActualizar', false)}>Guardar como otro</button></div>` : '') +
    html`<div class="tpaso">¿Cuánto comiste?</div><div class="seg etqmodos">${modos.map(m => html`<button class="${E.modo === m[0] ? 'on' : ''}" ${on('etqModo', m[0])}>${m[1]}</button>`)}</div>` +
    (E.modo === 'envase' ? html`<div class="tchips" style="margin-top:8px">${[['Todo', 1], ['La mitad', 0.5], ['Un tercio', 0.333], ['Un cuarto', 0.25]]
      .map(x => html`<button class="tch${Math.abs(E.valor - Number(x[1])) < 0.01 ? ' on' : ''}" ${on('etqFraccion', x[1])}>${x[0]}</button>`)}</div>` +
      (!i.envase ? html`<div class="tip acc" style="margin:8px 0 4px">La tabla no dice cuánto trae el envase. Escríbelo (viene al frente: "Contenido neto"):</div>` +
        html`<div class="row etqenv"><input id="etqEnvG" class="cant num" inputmode="decimal" placeholder="—" ${ev('change', 'etqEnvase', 'g', VALOR)}><span class="muted">${u}</span>${
        i.porcionG ? html`<span class="muted">o</span><input id="etqEnvP" class="cant num" inputmode="decimal" placeholder="—" ${ev('change', 'etqEnvase', 'porciones', VALOR)}><span class="muted">porciones</span>` : ''}</div>` : '') : '') +
    html`<div class="cantfila"><button class="mini" ${on('etqPaso', -1)} aria-label="Menos">−</button>` +
    html`<input id="etqValor" class="cant num" inputmode="decimal" value="${NUT.r1(E.valor)}" ${ev('input', 'etqValor', VALOR)} aria-label="Cantidad">` +
    html`<span class="u">${ETQ_UNIDAD[E.modo] || u}</span><button class="mini" ${on('etqPaso', 1)} aria-label="Más">+</button></div>` +
    html`<div class="rectot" id="etqTot">${etqTotalHtml()}</div>` +
    html`<details class="etqdet"><summary>Valores por 100 ${u} (corrige si algo se leyó mal)</summary><div class="pcs">` +
      html`${campo('p', 'Proteína')}${campo('c', 'Carbos')}${campo('f', 'Grasa')}${campo('k', 'kcal')}${campo('fib', 'Fibra')}</div></details>` +
    html`<div class="tpaso">¿Es de tu licuado?</div><div class="tchips">` +
      html`${[['leche', 'Mi leche de siempre'], ['proteina', 'Mi proteína de siempre'], ['', 'No']].map(r => html`<button class="tch${a.rol === r[0] ? ' on' : ''}" ${on('etqRol', r[0])}>${r[1]}</button>`)}</div>` +
    (paraReceta() ? html`<div class="acts"><button class="btn" ${on('etqGuardar', false)}>Guardar y usar en la receta</button></div>`
      : html`<div class="acts"><button class="btn ghost" ${on('etqGuardar', false)}>Solo guardar</button><button class="btn" id="etqAgregar"${g > 0 ? '' : ' disabled'} ${on('etqGuardar', true)}>Agregar</button></div>`);
}
// Escribir la cantidad recalcula al instante sin repintar (no se cierra el teclado)
function etqValor(v) {
  ETQ.valor = numeroEscrito(v) || 0;
  $('etqTot').innerHTML = etqTotalHtml();
  const g = etqGramos(), b = $('etqAgregar'); if (b) b.disabled = !(g > 0);
}
function etqPaso(d) { const p = ETQ_PASO[ETQ.modo] || 1; ETQ.valor = Math.max(0, Math.round((ETQ.valor + d * p) * 1000) / 1000); hap('tecla'); pintarEtiqueta(); }
// Cambiar de forma de contar conserva lo que ya llevabas (60 g → 6 piezas)
function etqModo(m) {
  const g = etqGramos(), i = ETQ.info;
  const por = { g: 1, piezas: i.pieza, porciones: i.porcionG, envase: i.envase }[m];
  ETQ.modo = m;
  ETQ.valor = g > 0 && por ? Math.round(g / por * (m === 'envase' ? 100 : 10)) / (m === 'envase' ? 100 : 10) : m === 'g' ? (i.porcionG || 100) : 1;
  pintarEtiqueta();
}
function etqFraccion(v) { ETQ.modo = 'envase'; ETQ.valor = v; pintarEtiqueta(); }
function etqEnvase(tipo, v) {
  const n = numeroEscrito(v), i = ETQ.info;
  if (!(n > 0)) return;
  i.envase = NUT.r1(tipo === 'porciones' ? n * i.porcionG : n); i.envaseDe = 'mano';
  ETQ.al.por = ETQ.al.por.filter(x => x[0] !== 'Todo el envase').concat([['Todo el envase', i.envase]]);
  pintarEtiqueta();
}
function etqNumero(k, v) { if (['p', 'c', 'f', 'k', 'fib'].includes(k)) { ETQ.al[k] = numeroEscrito(v) || 0; pintarEtiqueta(); } }
function etqTexto(k, v) { if (k === 'n') ETQ.al.n = String(v).slice(0, 60); else if (k === 'marca') ETQ.al.marca = String(v).slice(0, 40); }
function etqActualizar(b) { ETQ.actualizar = !!b; pintarEtiqueta(); }
function etqRol(r) { ETQ.al.rol = r; pintarEtiqueta(); }
function etqGuardar(agregar) {
  const E = ETQ, a = E.al, c = nutCfg(), g = etqGramos();
  if (!(a.p >= 0) || !(a.k >= 0)) return toast('Revisa la proteína y las calorías');
  if (agregar && !(g > 0)) return toast(g === null ? 'Escribe cuánto trae el envase' : 'Pon cuánto comiste');
  const id = E.actualizar && E.prev ? E.prev : 'p:' + uid();
  const prod = { id: id, n: a.n, marca: a.marca || '', u: a.u || 'g', p: NUT.r1(a.p), c: NUT.r1(a.c), f: NUT.r1(a.f), k: Math.round(a.k), fib: NUT.r1(a.fib || 0),
                 por: a.por || [], src: 'etiqueta', code: a.code || '', ts: Date.now() };
  c.productos = c.productos.filter(x => x.id !== id).concat([prod]); c.productos = NUT.recortarProductos(c);
  if (a.rol === 'leche' || a.rol === 'proteina') NUT.cambiarRol(c.recetas, a.rol, id, a.rol === 'proteina' && prod.por[0] ? prod.por[0][1] : null);
  guardarNut(c);
  ETQ = null;
  if (usarEnReceta(prod)) { hap('ok'); pintarComida(); actualizarWidgets(); return; }
  if (agregar && E.desdeIA && COMIDA_IA && COMIDA_IA.para) { hap('ok'); return usarEnCambio(prod, g); }   // era para cambiar algo ya anotado
  if (agregar) {
    const m = NUT.macros(prod, g), n = prod.n + ' · ' + NUT.r1(g) + ' ' + prod.u;
    agregarAProt([nuevoRegistro(Object.assign({ n: n.slice(0, 60), q: g, u: prod.u, src: 'etiqueta', ref: id }, m))], [comidaActual()]);
    contarUso(id);
    if (E.desdeIA) { COMIDA_IA = null; COMIDA_SEQ++; }
    cerrarModal(); hap('ok'); cambiarProt(); toast('+' + NUT.r1(m.p) + ' g · ' + Math.round(m.k) + ' kcal ✓' + (E.actualizar && E.prev ? ' · producto actualizado' : ''));
  } else { cerrarModal(); hap('ok'); toast(E.actualizar && E.prev ? 'Producto actualizado ✓' : 'Guardado en tus productos ✓'); }
  pintarComida(); actualizarWidgets();
}
// La etiqueta no se leyó completa (un galón curvo, la tabla de lado): otra foto y se leen todas juntas
function otraFotoEtiqueta() {
  const E = ETQ;
  pedirFoto('otraEtiqueta'); FOTO.antes = E.fotos.slice(); FOTO.nota = E.nota; FOTO.desdeIA = E.desdeIA;
}
// Escribir los datos de la etiqueta a mano (cuando la foto no sirve): lo de 1 porción y se calcula igual que con la foto
let ETQ_MANO = null;
function etiquetaAMano() {
  ETQ_MANO = ETQ_MANO || { nombre: '', u: 'g', cant: '', piezas: '', porciones: '', p: '', c: '', f: '', k: '' };
  const M = ETQ_MANO, campo = (k, nom, ph) => html`<label class="pc"><span>${nom}</span><input class="num" inputmode="decimal" placeholder="${ph || ''}" value="${M[k]}" ${ev('change', 'manoCampo', k, VALOR)}></label>`;
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Datos de la etiqueta</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    html`<input class="campo" placeholder="Nombre (ej. Leche Lala entera)" value="${M.nombre}" ${ev('change', 'manoCampo', 'nombre', VALOR)}>` +
    html`<div class="tchips">${[['g', 'Sólido (g)'], ['ml', 'Líquido (ml)']].map(x => html`<button class="tch${M.u === x[0] ? ' on' : ''}" ${on('manoCampo', 'u', x[0])}>${x[1]}</button>`)}</div>` +
    html`<div class="tpaso">1 porción</div><div class="pcs">${campo('cant', 'Porción (' + M.u + ')', '250')}${campo('piezas', 'Piezas', '—')}${campo('porciones', 'Porciones por envase', '—')}</div>` +
    html`<div class="tpaso">En esa porción</div><div class="pcs">${campo('p', 'Proteína')}${campo('c', 'Carbos')}${campo('f', 'Grasa')}${campo('k', 'kcal')}</div>` +
    html`<div class="muted" style="font-size:12.5px;margin-top:6px">Si la etiqueta da "por 100 ${M.u}", pon 100 en la porción. Un galón son 3,785 ml.</div>` +
    html`<div class="acts"><button class="btn" ${on('manoListo')}>Continuar</button></div>`;
  if (!$('modal').classList.contains('show')) abrirModal();
}
function manoCampo(k, v) { if (k === 'nombre' || k === 'u') ETQ_MANO[k] = String(v).slice(0, 60); else ETQ_MANO[k] = v; if (k === 'u') etiquetaAMano(); }
function manoListo() {
  const M = ETQ_MANO, n = k => { const x = numeroEscrito(M[k]); return x > 0 ? x : null; };
  if (!n('cant')) return toast('Pon de cuánto es la porción');
  if (n('p') === null && n('k') === null) return toast('Pon al menos la proteína o las kcal');
  ETQ_MANO = null;
  abrirEtiqueta({ es_etiqueta: true, nombre: M.nombre || 'Producto', u: M.u, declarada: 'porcion', por100: null,
    porcion: { texto: n('piezas') ? n('piezas') + ' piezas' : '1 porción', cant: n('cant'), piezas: n('piezas'), p: n('p') || 0, c: n('c') || 0, f: n('f') || 0, k: n('k'), fib: 0 },
    porciones_envase: n('porciones'), consumo: null }, false);
}
// ¿Lo que escribiste es el texto de una tabla nutrimental? (varias palabras de tabla y números)
function pareceEtiqueta(t) {
  const pal = new Set((String(t).toLowerCase().match(/kcal|kj|energ[ií]a|contenido energ|prote[ií]nas?|grasas? (?:totales|saturadas)|carbohidratos|hidratos de carbono|porci[oó]n|sodio|az[uú]cares/g) || []).map(x => x.slice(0, 5)));
  return pal.size >= 3 && (String(t).match(/\d+(?:[.,]\d+)?/g) || []).length >= 4;
}
// Cámara y galería en el registro: la foto (etiqueta o comida) va junto con lo que escribiste
function fotoConNota(galeria) {
  const t = ($('iaComida') || {}).value || (COMIDA_IA && COMIDA_IA.texto) || '';
  (COMIDA_IA = COMIDA_IA || /** @type {any} */ ({})).texto = t;
  PARA_RECETA = null;
  const p = COMIDA_IA.para;
  pedirFoto(tipoDeFoto(), galeria); if (FOTO) { FOTO.nota = t; FOTO.para = p; }
}

/* ----- Producto nuevo (de la etiqueta o de Open Food Facts): revisas, lo guardas y puede ser tu leche o tu proteína de siempre ----- */
let PROD = null;
function confirmarProducto(al, avisos, crudo) {
  PROD = { al: Object.assign({}, al), avisos: avisos || [], porcionTxt: crudo && crudo.porcion ? crudo.porcion.texto : '' };
  if (!PROD.al.rol) PROD.al.rol = /leche|milk/i.test(al.n) ? 'leche' : /prote|whey|iso/i.test(al.n) || al.p > 50 ? 'proteina' : '';
  pintarProducto();
  if (!$('modal').classList.contains('show')) abrirModal();
}
function pintarProducto() {
  const a = PROD.al, u = a.u || 'g', por = a.por && a.por[0], pieza = a.por && a.por[1] && /^1 /.test(a.por[1][0]) ? a.por[1] : null;
  const campo = (k, nom) => html`<label class="pc"><span>${nom}</span><input class="num" inputmode="decimal" value="${a[k] === null || a[k] === undefined ? '' : a[k]}" ${ev('change', 'prodNumero', k, VALOR)}></label>`;
  const pm = por ? NUT.macros(a, por[1]) : null;
  $('sheet').innerHTML = html`<div class="row between"><div class="t2">Revisa el producto</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    (PROD.avisos.length ? html`<div class="tip acc" style="margin:8px 0">${PROD.avisos.map((x, k) => html`${k ? html`<br>` : ''}${x}`)}</div>` : '') +
    html`<input class="campo" value="${a.n}" ${ev('change', 'prodTexto', 'n', VALOR)} aria-label="Nombre">` +
    html`<input class="campo" value="${a.marca || ''}" placeholder="Marca" ${ev('change', 'prodTexto', 'marca', VALOR)} aria-label="Marca">` +
    html`<div class="muted" style="margin:2px 0 6px">Por 100 ${u} (si la etiqueta solo traía la porción, ya se convirtió):</div>` +
    html`<div class="pcs">${campo('p', 'Proteína')}${campo('c', 'Carbos')}${campo('f', 'Grasa')}${campo('k', 'kcal')}${campo('fib', 'Fibra')}</div>` +
    html`<div class="row" style="gap:8px;align-items:center;margin:10px 0"><span class="muted">1 porción =</span><input class="cant num" style="width:80px" inputmode="decimal" value="${por ? por[1] : ''}" placeholder="—" ` +
      html`${ev('change', 'prodPorcion', VALOR)}><span class="muted">${u}${pm ? html` → <b style="color:var(--text)">${NUT.r1(pm.p)} g prot</b> · ${Math.round(pm.k)} kcal` : ''}</span></div>` +
    (pieza ? html`<div class="tip" style="margin:0 0 10px"><span>La porción de la etiqueta es <b>${por[0]}</b>: <b>${pieza[0]} = ${pieza[1]} ${u}</b> → ${Math.round(NUT.macros(a, pieza[1]).k)} kcal.</span></div>` : '') +
    html`<div class="tpaso">¿Es de tu licuado?</div><div class="tchips">` +
      html`${[['leche', 'Mi leche de siempre'], ['proteina', 'Mi proteína de siempre'], ['', 'No']].map(r => html`<button class="tch${a.rol === r[0] ? ' on' : ''}" ${on('prodRol', r[0])}>${r[1]}</button>`)}</div>` +
    (a.rol === 'proteina' && !por ? html`<div class="muted" style="font-size:12.5px">Pon cuánto pesa 1 scoop para que tu licuado use uno.</div>` : '') +
    (paraReceta() ? html`<div class="acts"><button class="btn" ${on('guardarProducto', false)}>Guardar y usar en la receta</button></div>`
      : html`<div class="acts"><button class="btn ghost" ${on('guardarProducto', false)}>Guardar</button><button class="btn" ${on('guardarProducto', true)}>Guardar y agregar${pieza ? ' ' + pieza[0] : por ? ' 1 porción' : ''}</button></div>`);
}
function guardarProducto(agregar) {
  const a = PROD.al, c = nutCfg();
  if (!(a.p >= 0) || !(a.k >= 0)) return toast('Revisa la proteína y las calorías');
  const prev = c.productos.find(p => (a.code && p.code === a.code) || p.n.toLowerCase() === a.n.toLowerCase());
  const id = prev ? prev.id : 'p:' + uid();
  const prod = { id: id, n: a.n, marca: a.marca || '', u: a.u || 'g', p: NUT.r1(a.p), c: NUT.r1(a.c), f: NUT.r1(a.f), k: Math.round(a.k), fib: NUT.r1(a.fib || 0),
                 por: a.por || [], src: a.src || 'etiqueta', code: a.code || '', ts: Date.now() };
  c.productos = c.productos.filter(p => p.id !== id).concat([prod]); c.productos = NUT.recortarProductos(c);
  let msg = 'Guardado en tus productos';
  if (a.rol === 'leche' || a.rol === 'proteina') {
    const n = NUT.cambiarRol(c.recetas, a.rol, id, a.rol === 'proteina' && prod.por[0] ? prod.por[0][1] : null);
    if (n) msg = (a.rol === 'leche' ? 'Tu licuado ya usa esta leche' : 'Tu licuado ya usa esta proteína') + ' ✓';
  }
  guardarNut(c);
  PROD = null; hap('ok');
  if (usarEnReceta(prod)) { pintarComida(); actualizarWidgets(); return; }
  cerrarModal();
  // Si la porción es de varias piezas, se agrega UNA (en la siguiente pantalla se cambia si comiste más)
  if (agregar) { const q = prod.por[1] && /^1 /.test(prod.por[1][0]) ? prod.por[1][1] : prod.por[0] ? prod.por[0][1] : 100; BUS = null; pedirCantidadDirecta(prod, q); }
  toast(msg); pintarComida(); actualizarWidgets();
}
function pedirCantidadDirecta(al, q) { CANT = { al: al, q: q, elegir: null, bus: null }; pintarCantidad(); abrirModal(); }

// Botones de la cámara y del producto
function prodNumero(k, v) { if (['p', 'c', 'f', 'k', 'fib'].includes(k)) { PROD.al[k] = numeroEscrito(v) || 0; pintarProducto(); } }
function prodTexto(k, v) { if (k === 'n') PROD.al.n = String(v).slice(0, 60); else if (k === 'marca') PROD.al.marca = String(v).slice(0, 40); }
function prodPorcion(v) {
  const n = numeroEscrito(v), txt = PROD.porcionTxt || (PROD.al.por && PROD.al.por[0] ? PROD.al.por[0][0] : '') || '1 porción', pz = NUT.piezasDePorcion(txt);
  PROD.al.por = n > 0 ? [[txt, n]].concat(pz ? [['1 ' + pz.nombre, NUT.r1(n / pz.n)]] : []) : [];
  pintarProducto();
}
function prodRol(r) { PROD.al.rol = r; pintarProducto(); }
