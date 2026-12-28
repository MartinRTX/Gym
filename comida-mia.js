/* ===================== TUS COMIDAS (v13.1): favoritas, comidas compuestas y cambiar lo que ya anotaste =====================
   - La estrella (en Tu día, al buscar y en lo que calcula la IA) pone una comida en «Con un toque»; «Editar» ahí mismo las arregla.
   - Una comida compuesta (licuado, desayuno) es una receta tuya: se arma escribiendo o buscando lo que lleva.
   - Lo que ya anotaste se puede cambiar: agregarle más o cambiarlo completo, escribiéndolo o con foto. */

/* ----- La estrella ----- */
const ICO_ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>';
const estrella = (si, nombre, accion) => crudo(html`<button class="estrella${si ? ' on' : ''}" aria-pressed="${si ? 'true' : 'false'}" aria-label="Favorita: ${nombre}" ${accion}>${crudo(ICO_ESTRELLA)}</button>`);
// Los botones de fábrica y tus recetas no viven en DATA.comidas: aquí se guarda cuáles pusiste (si) y cuáles quitaste (no)
const accesos = () => Object.assign({ si: [], no: [] }, ajuste('accesos', null) || {});
// Hasta 40 letras: si no cabe se corta el nombre, no la cantidad ("… · 3 pzas")
const nombreFav = n => { const s = String(n), t = (s.length > 40 ? s.replace(/ ?\([^)]*\)/g, '') : s).replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim(), fin = (/ · [^·]{1,14}$/.exec(t) || [''])[0]; return t.length <= 40 ? t : t.slice(0, 40 - fin.length).trim() + fin; };
function esFavorita(k) {
  if (k[0] === '@') return /^@r-/.test(k) ? !accesos().no.includes(k) : accesos().si.includes(k);
  return FOODS.some(f => f.k === k) ? accesos().si.includes(k) : (DATA.comidas || []).some(c => clavePropia(c.t, c.g) === k);
}
function ponerAcceso(k, si) {
  const a = accesos(); a.si = a.si.filter(x => x !== k); a.no = a.no.filter(x => x !== k);
  (si ? a.si : a.no).push(k); setAjuste('accesos', a);
}
function guardarComidas(l) { DATA.comidas = l.slice(0, 30); LS.set('gym_data', DATA); encolar('saveConfig', [{ comidas: DATA.comidas }], 'cfg-comidas'); }
// o = { t, g, c, f, k, fib }: una comida tuya con sus números
function ponerFavorita(o, si) {
  const t = nombreFav(o.t), resto = (DATA.comidas || []).filter(c => c.t !== t);
  if (si && resto.length >= 30) { toast('Ya tienes 30 favoritas: quita una para agregar otra'); return false; }
  const n = v => v === null || v === undefined ? undefined : NUT.r1(v), x = { t: t, g: Math.round(o.g || 0) };
  if (o.k !== null && o.k !== undefined) Object.assign(x, { c: n(o.c) || 0, f: n(o.f) || 0, k: Math.round(o.k), fib: n(o.fib) || 0 });
  guardarComidas(si ? [x].concat(resto) : resto);
  return true;
}
const avisoFav = si => { hap('tecla'); toast(si ? 'En «Con un toque»' : 'Ya no está en «Con un toque»'); };
// De algo que ya anotaste: su receta o botón de siempre si salió de ahí; si no, su nombre y sus números
function accesoDe(k) {
  const r = regDe(k), de = !r ? k : r.src === 'receta' && recetaDe(r.ref) ? '@' + r.ref : r.src === 'boton' ? r.ref : '';
  if (de && (de[0] === '@' || FOODS.some(f => f.k === de))) return { k: de, o: null };
  const m = macrosDe(k), viejo = r ? null : RE_PROPIO.exec(k), t = nombreFav(viejo ? viejo[1] : tDe(k));
  return { k: clavePropia(t, m.p || 0), o: { t: t, g: m.p || 0, c: m.c, f: m.f, k: m.k, fib: m.fib } };
}
const favDe = k => { const a = accesoDe(k); return a.o ? (DATA.comidas || []).some(c => c.t === a.o.t) : esFavorita(a.k); };
function favDelDia(i) {
  const a = accesoDe(prot[i]), si = !favDe(prot[i]);
  if (a.o ? !ponerFavorita(a.o, si) : (ponerAcceso(a.k, si), false)) return;
  avisoFav(si); pintarComida();
}
function favCantidad() { CANT.fav = !CANT.fav; hap('tecla'); pintarCantidad(); }

/* ----- «Con un toque»: cuáles salen, en qué orden y su editor ----- */
// Primero las que tienen estrella; dentro de cada grupo, lo que más usas
function comidasOrdenadas(todas) {
  const cuenta = LS.get('gym_food_counts', {}), a = accesos(), vistas = {};
  const lista = misComidas().concat(recetasComoBotones().filter(r => todas || /^@r-/.test(r.k) || a.si.includes(r.k)), FOODS.filter(f => f.k !== 'Licuado')).filter(f => !vistas[f.k] && (vistas[f.k] = true));
  return lista.map((f, i) => ({ f: Object.assign({}, f, { fav: esFavorita(f.k) }), i: i, n: cuenta[f.k] || 0 })).filter(x => todas || !a.no.includes(x.f.k))
    .sort((x, y) => (y.f.fav ? 1 : 0) - (x.f.fav ? 1 : 0) || y.n - x.n || x.i - y.i).map(x => x.f);
}
function abrirAccesos() { pintarAccesos(); abrirModal('completa'); }
function pintarAccesos() {
  const l = comidasOrdenadas(true), no = accesos().no, y = $('modal').classList.contains('show') ? $('sheet').scrollTop : 0;
  const fila = f => { const m = macrosDe(f.k) || {}, mia = !FOODS.some(x => x.k === f.k);
    return crudo(html`<div class="acc-f">${estrella(f.fav, f.t, on('accesoEstrella', f.k))}<span class="nm">${f.t}<small>${f.g} g de proteína${m.k ? ' · ' + Math.round(m.k) + ' kcal' : ''}${f.rec ? ' · compuesta' : ''}</small></span>` +
      (mia ? html`<button class="btn ghost sm" ${f.rec ? on('abrirReceta', f.k.slice(1)) : on('editarAcceso', f.k)}>Editar</button>` : html`<button class="btn ghost sm" ${on('ocultarAcceso', f.k)}>${no.includes(f.k) ? 'Mostrar' : 'Quitar'}</button>`) + html`</div>`); };
  const fav = l.filter(f => f.fav), otras = l.filter(f => !f.fav);
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">Con un toque</div><button class="cerrar" ${on('cerrarAccesos')} aria-label="Cerrar">✕</button></div>` +
    html`<p class="nv-txt">Las que tienen estrella salen primero.</p><div class="acc-mas"><button class="btn" ${on('editarAcceso', '')}>Agregar una comida</button><button class="btn ghost" ${on('nuevaReceta')}>${textoCrear()}</button></div>` +
    (fav.length ? html`<div class="tpaso">Tus accesos directos</div><div class="acc-l">${fav.map(fila)}</div>` : '') + (otras.length ? html`<div class="tpaso">Las demás</div><div class="acc-l">${otras.map(fila)}</div>` : '');
  $('sheet').scrollTop = y;
}
function cerrarAccesos() { cerrarModal(); pintarComida(); }
function accesoEstrella(k) {
  const si = !esFavorita(k), c = (DATA.comidas || []).find(x => clavePropia(x.t, x.g) === k);
  // Quitarle la estrella a una tuya la borra de aquí: se puede deshacer
  if (c) { const antes = DATA.comidas.slice(); guardarComidas(antes.filter(x => x !== c)); hap('tecla'); toast(c.t + ': ya no está en «Con un toque»', '', { txt: 'Deshacer', fn: () => { guardarComidas(antes); if ($('sheet').querySelector('.acc-l')) pintarAccesos(); pintarComida(); } }); }
  else { ponerAcceso(k, si); avisoFav(si); }
  pintarAccesos();
}
function ocultarAcceso(k) { const a = accesos(), esta = a.no.includes(k); a.no = a.no.filter(x => x !== k); if (!esta) { a.no.push(k); a.si = a.si.filter(x => x !== k); } setAjuste('accesos', a); hap('tecla'); pintarAccesos(); }

// Agregar o corregir uno a mano: escribes qué es y se calcula, lo buscas, o pones tú los números
/** @type {any} */
let ACC = null;
function editarAcceso(k) {
  const c = k ? (DATA.comidas || []).find(x => clavePropia(x.t, x.g) === k) : null;
  ACC = { antes: c ? c.t : '', t: c ? c.t : '', p: c ? c.g : '', c: c ? c.c : '', f: c ? c.f : '', k: c ? c.k : '', fib: c ? c.fib : 0, txt: '', error: '', cargando: false };
  pintarAcceso(); abrirModal('completa');
}
function pintarAcceso() {
  const A = ACC, campo = (k, nom) => html`<label class="pc"><span>${nom}</span><input class="num" inputmode="decimal" value="${A[k] === undefined || A[k] === null ? '' : A[k]}" ${ev('change', 'accesoCampo', k, VALOR)}></label>`;
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">${A.antes ? 'Editar acceso directo' : 'Agregar una comida'}</div><button class="cerrar" ${on('abrirAccesos')} aria-label="Regresar">${ICO_ATRAS}</button></div>` +
    html`<label class="nv-campo"><span>Qué es y cuánto</span><textarea id="accTxt" class="campo" rows="2" maxlength="300" placeholder="Ej. 2 huevos con frijoles y 2 tortillas" ${ev('input', 'accesoCampo', 'txt', VALOR)}>${A.txt}</textarea></label>` +
    html`<div class="acts"><button class="btn ghost" ${on('accesoBuscar')}>Buscar</button><button class="btn" ${on('accesoCalcular')}${A.cargando ? ' disabled' : ''}>${A.cargando ? 'Calculando…' : 'Calcular'}</button></div>${A.error ? html`<p class="nv-error" role="alert">${A.error}</p>` : ''}` +
    html`<label class="nv-campo"><span>Nombre del botón</span><input id="accNom" class="campo" maxlength="40" value="${A.t}" placeholder="Ej. Mi desayuno" ${ev('input', 'accesoCampo', 't', VALOR)}></label>` +
    html`<div class="pcs">${campo('p', 'Proteína')}${campo('c', 'Carbos')}${campo('f', 'Grasa')}${campo('k', 'kcal')}</div><button class="btn block" style="margin-top:16px" ${on('guardarAcceso')}>Guardar</button>`;
}
function accesoCampo(k, v) {
  if (k === 'txt' || k === 't') { ACC[k] = v; return; }
  const n = numeroEscrito(v); ACC[k] = n >= 0 ? NUT.r1(n) : '';
  if (k !== 'k') { ACC.k = Math.round(4 * (ACC.p || 0) + 4 * (ACC.c || 0) + 9 * (ACC.f || 0)); pintarAcceso(); }
}
async function accesoCalcular() {
  const A = ACC; if (!A.txt.trim()) return toast('Escribe qué es');
  A.cargando = true; A.error = ''; pintarAcceso();
  try {
    const l = await itemsDeTexto(A.txt.trim()), suma = k => NUT.r1(l.reduce((a, x) => a + (Number(x[k]) || 0), 0));
    Object.assign(A, { p: suma('g'), c: suma('c'), f: suma('f'), k: Math.round(suma('k')), fib: suma('fib') });
    if (!A.t.trim()) A.t = nombreFav(A.txt.trim().charAt(0).toUpperCase() + A.txt.trim().slice(1));
  } catch (e) { A.error = e.message; }
  A.cargando = false;
  if (ACC === A && $('accTxt')) pintarAcceso();
}
function accesoBuscar() {
  const A = ACC, volver = () => { ACC = A; pintarAcceso(); abrirModal('completa'); };
  abrirBuscador({ q: A.txt, para: 'este botón', volver: volver, elegir: (al, q) => { const m = NUT.macros(al, q || 100); recordarAlimento(al); Object.assign(A, { t: A.t || nombreFav(al.n), p: NUT.r1(m.p), c: NUT.r1(m.c), f: NUT.r1(m.f), k: Math.round(m.k), fib: NUT.r1(m.fib || 0) }); volver(); } });
}
function guardarAcceso() {
  const A = ACC, t = nombreFav(A.t);
  if (!t) return toast('Ponle nombre');
  if (!(A.p > 0) && !(A.k > 0)) return toast('Calcúlalo o pon sus números');
  if (A.antes) DATA.comidas = (DATA.comidas || []).filter(c => c.t !== A.antes);
  if (!ponerFavorita({ t: t, g: A.p || 0, c: A.c || 0, f: A.f || 0, k: A.k || 0, fib: A.fib }, true)) return;
  ACC = null; hap('ok'); toast(t + ': en «Con un toque»'); pintarComida(); abrirAccesos();
}
// Lo que escribes → cada cosa con sus gramos y macros: al instante si está en lo básico; si no, con la IA
async function itemsDeTexto(texto, previo) {
  const ya = previo ? null : comidaAlInstante(texto);
  if (ya) return ya.items;
  if (!DATA.ia) throw new Error('No lo reconocí sin la IA. Escríbelo más simple, como «1 plátano», o búscalo');
  if (!navigator.onLine) throw new Error('Sin señal no puedo preguntarle a la IA. Búscalo en el catálogo');
  let r;
  try { r = await conLimite(insistirIA(() => apiPost('comidaIA', [(previo || '') + texto, { meta: metaProt(), llevas: protTotal() }]), { sigue: () => true, esperas: [1500, 4000], avisar: () => {} }), 45000); }
  catch (e) { throw new Error(e.message === 'tiempo' ? 'La IA tardó demasiado. Prueba otra vez' : porqueIA(e)); }
  if (!r || !r.items || !r.items.length) throw new Error('La IA no reconoció la comida. Dilo con otras palabras');
  return r.items;
}

/* ----- Comidas compuestas: el editor de receta de siempre, empezando vacío ----- */
function nuevaReceta() {
  if (nutCfg().recetas.length >= NUT.MAX_RECETAS) return toast('Ya tienes ' + NUT.MAX_RECETAS + ' comidas compuestas: borra una para crear otra');
  if (!REC_ED || !REC_ED.nueva) REC_ED = Object.assign({ id: '', nueva: true, items: [], n: '', deCena: false, cambio: true }, borradores().nueva);
  volverReceta();
}
// Lo que llevas de una receta se guarda en el celular con cada cambio: si se cierra (atrás, tocar afuera, la app), ahí sigue
const borradores = () => LS.get('gym_rec_borrador', {}), claveBorrador = e => e.nueva ? 'nueva' : e.id;
const hayBorrador = e => !!((e.txt || '').trim() || (e.cambio && (!e.nueva || e.items.length || e.n.trim())));
function guardarBorrador(e) {
  if (e.tirado) return;
  const b = borradores();
  if (hayBorrador(e)) b[claveBorrador(e)] = { items: e.items, n: e.n, txt: e.txt || '', cambio: e.cambio }; else delete b[claveBorrador(e)];
  LS.set('gym_rec_borrador', b);
}
function quitarBorrador(k) { const b = borradores(); delete b[k]; LS.set('gym_rec_borrador', b); }
// Se cerró la ventana con una receta a medias (cerrarModal pasa por aquí): dice que se guardó y deja seguir
function recetaCerrada() {
  const e = REC_ED;
  if (!e || e.fuera || paraReceta()) return;
  e.fuera = true;
  if (!hayBorrador(e)) return;
  guardarBorrador(e); if (TAB === 'Comida') pintarComida();
  toast('Se guardó lo que llevabas', '', { txt: 'Seguir', fn: () => { REC_ED = e; volverReceta(); } });
}
function recDescartar() {
  const e = REC_ED; quitarBorrador(claveBorrador(e)); e.tirado = true; REC_ED = null;
  if (e.nueva) nuevaReceta(); else abrirReceta(e.id, e.deCena);
  hap('tecla'); toast(e.nueva ? 'Empezaste de cero' : 'Cambios descartados', '', { txt: 'Deshacer', fn: () => { e.tirado = false; REC_ED = e; volverReceta(); } });
}
const textoCrear = () => borradores().nueva ? 'Seguir con tu comida compuesta' : 'Crear comida compuesta';
function volverReceta() { pintarReceta(); if (!$('modal').classList.contains('show')) abrirModal(); }
const recetaPropia = e => e.nueva || /^r-/.test(e.id);
function recNombre(v) { REC_ED.n = v; REC_ED.cambio = true; guardarBorrador(REC_ED); }
function recTexto(v) { REC_ED.txt = v; guardarBorrador(REC_ED); }
// "1 plátano, 250 ml de leche y 1 scoop": cada cosa entra como ingrediente
async function recEscribir() {
  const e = REC_ED, t = $('recTxt'), txt = t ? t.value.trim() : '';
  if (!txt) return toast('Escribe qué lleva');
  e.txt = txt; e.cargando = true; e.error = ''; pintarReceta();
  let l = [], error = '';
  try { l = await itemsDeTexto(txt); } catch (err) { error = err.message; }
  e.cargando = false;
  if (e.tirado) return;
  // Si mientras tanto la cerraste y la volviste a abrir, va a la que tienes abierta
  const v = REC_ED && claveBorrador(REC_ED) === claveBorrador(e) ? REC_ED : e;
  l.forEach(x => v.items.push({ ref: x.ref || productoDeItem(x), q: NUT.r1(x.gramos > 0 ? x.gramos : 100) }));
  v.error = error;
  if (l.length) { if ((v.txt || '').trim() === txt) v.txt = ''; v.cambio = true; hap('ok'); }
  if (v === REC_ED && !v.fuera && $('recTxt')) pintarReceta(); else guardarBorrador(v);
}
// Algo que calculó la IA (trae sus gramos) guardado como producto tuyo, por 100 g
function productoDeItem(x) {
  const cfg = nutCfg(), f = 100 / (x.gramos > 0 ? x.gramos : 100), id = 'p:' + uid();
  cfg.productos.push({ id: id, n: String(x.nombre).slice(0, 60), marca: '', u: 'g', p: NUT.r1(x.g * f), c: NUT.r1((x.c || 0) * f), f: NUT.r1((x.f || 0) * f), k: Math.round((x.k || 0) * f), fib: NUT.r1((x.fib || 0) * f), por: [], src: 'ia', code: '', ts: Date.now() });
  guardarNut(cfg); return id;
}
// Deja lo que editaste en tus recetas (y crea la nueva). false: falta algo
function ponerReceta() {
  const e = REC_ED, c = nutCfg(), n = e.n.trim().slice(0, 50), borrador = claveBorrador(e);
  if (e.cargando) { toast('Espera a que termine de calcular'); return false; }
  if (recetaPropia(e) && !n) { toast('Ponle nombre'); const i = $('recNombre'); if (i) i.focus(); return false; }
  if (!e.items.length) { toast('Agrega lo que lleva'); return false; }
  if (e.nueva) { e.id = 'r-' + uid(); e.nueva = false; c.recetas.push({ id: e.id, n: n, ico: '', m: '', items: e.items }); }
  else { const r = c.recetas.find(x => x.id === e.id); r.items = e.items; if (recetaPropia(e)) r.n = n; }
  c.productos = NUT.recortarProductos(c); guardarNut(c); e.cambio = false; quitarBorrador(borrador);
  return true;
}
function recBorrar() {
  const id = REC_ED.id, c = nutCfg(), r = c.recetas.find(x => x.id === id), i = c.recetas.indexOf(r);
  c.recetas.splice(i, 1); guardarNut(c); quitarBorrador(id); REC_ED.tirado = true; REC_ED = null; cerrarModal(); hap('ok'); pintarComida();
  toast(r.n + ': borrada', '', { txt: 'Deshacer', fn: () => { const d = nutCfg(); d.recetas.splice(i, 0, r); guardarNut(d); pintarComida(); } });
}

/* ----- Cambiar algo que ya anotaste: agregarle más o cambiarlo completo ----- */
// Se calcula en la tarjeta de siempre (porciones, corregir, preguntar a la IA); COMIDA_IA.para dice a qué registro va
const resumenDe = k => { const r = regDe(k), m = macrosDe(k), l = r && (r.partes || partesSiNoCambio(r)); return tDe(k) + (l && l.length ? ' (' + l.map(x => x.n + ' ' + Math.round(x.q || 0) + ' g').join(', ') + ')' : '') + ', ' + Math.round(m.p || 0) + ' g de proteína' + (m.k ? ', ' + Math.round(m.k) + ' kcal' : ''); };
function modoCambio(m) { ITEM_ED.modo = m; ITEM_ED.txt = ($('camTxt') || {}).value || ''; hap('tecla'); pintarItemDia(); }
function bloqueCambio(E) {
  const m = E.modo || 'sumar', foto = DATA.ia && scriptNut();
  return html`<div class="tpaso">¿Comiste más o fue otra cosa?</div><div class="nv-chips" role="group">${[['sumar', 'Agregarle más'], ['cambiar', 'Cambiarla']].map(x => html`<button class="${m === x[0] ? 'on' : ''}" aria-pressed="${m === x[0] ? 'true' : 'false'}" ${on('modoCambio', x[0])}>${x[1]}</button>`)}</div>` +
    html`<textarea id="camTxt" class="campo cam-txt" rows="2" maxlength="300" aria-label="Qué cambia" placeholder="${m === 'sumar' ? 'Ej. 2 tortillas y un huevo más' : 'Ej. fueron 3 quesadillas, o: era sin arroz'}">${E.txt || ''}</textarea>` +
    html`<div class="cam-ops">${foto ? html`<button class="mic" ${on('cambioFoto', false)} aria-label="Tomar foto">${crudo(ICO_CAM)}</button><button class="mic" ${on('cambioFoto', true)} aria-label="Elegir de la galería">${crudo(ICO_GAL)}</button>` : ''}<button class="mic" ${on('cambioBuscar')} aria-label="Buscar en el catálogo">${crudo(ICO_LUPA)}</button><button class="btn" ${on('cambioCalcular')}>Calcular</button></div>`;
}
function empezarCambio() {
  const E = ITEM_ED, txt = (($('camTxt') || {}).value || '').trim(), modo = E.modo || 'sumar';
  COMIDA_SEQ++; ITEM_ED = null;
  COMIDA_IA = /** @type {any} */ ({ texto: txt, para: { dia: diaComida(), k: E.k, n: tDe(E.k), modo: modo } });
  // "era sin arroz" solo se entiende sabiendo qué estaba anotado
  if (modo === 'cambiar') COMIDA_IA.previo = 'Ya tenía anotado: ' + resumenDe(E.k).slice(0, 230) + '. Dame la comida completa como quedó, según esto: ';
  return txt;
}
const verTarjetaIA = () => { const c = document.querySelector('.iacard'); if (c) c.scrollIntoView({ block: 'start' }); };
function cambioCalcular() {
  if (!(($('camTxt') || {}).value || '').trim()) return toast('Escribe qué cambia');
  empezarCambio(); cerrarModal(); if (TAB !== 'Comida') verTab('Comida'); else pintarComida();
  calcularComida(); verTarjetaIA();
}
function cambioFoto(galeria) { const t = empezarCambio(), p = COMIDA_IA.para; PARA_RECETA = null; cerrarModal(); pintarComida(); pedirFoto(tipoDeFoto(), galeria); if (FOTO) { FOTO.nota = t; FOTO.para = p; } }
function cambioBuscar() { const t = empezarCambio(); abrirBuscador({ q: t, para: 'esta comida', volver: () => { COMIDA_IA = null; cerrarModal(); pintarComida(); }, elegir: usarEnCambio }); }
function usarEnCambio(al, q) {
  const c = COMIDA_IA; recordarAlimento(al); BUS = null;
  if (!c || !c.para) return cerrarModal();
  c.items = (c.items || []).concat([Object.assign(itemDeAlimento(al, q || 100, null), { on: true, nota: '' })]); c.cargando = false; c.locales = null; c.error = ''; COMIDA_SEQ++;
  cerrarModal(); pintarComida(); verTarjetaIA();
}
const etiquetaCambio = p => p.modo === 'sumar' ? 'Agregarle a «' + p.n + '»' : 'Cambiar «' + p.n + '»';
// El registro queda en su lugar, con su hora y su comida; solo cambian el nombre, los números y lo que lleva
function aplicarCambioIA(items) {
  const c = COMIDA_IA, p = c.para; asegurarProt();
  const i = diaComida() === p.dia ? prot.indexOf(p.k) : -1;
  if (i < 0) { c.para = null; pintarComida(); return toast('Eso ya no está en ese día. Puedes agregarlo aparte'); }
  const r = regDe(p.k), m = macrosDe(p.k), antes = r ? Object.assign({}, r) : null, num = v => Number(v) || 0;
  const nuevas = [].concat.apply([], items.map(x => (x.ingredientes || []).length ? x.ingredientes.map(g => ({ n: g.nombre, q: g.gramos, u: 'g', p: g.g, c: g.c, f: g.f, k: g.k, fib: g.fib })) : [{ n: x.nombre, q: x.gramos || null, u: 'g', p: x.g, c: x.c, f: x.f, k: x.k, fib: x.fib }]));
  const nombre = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0], nom = items.map(x => x.nombre), corto = p.n.replace(/ · [\d.,]+ (g|ml|pzas?)$/, '');
  const viejas = p.modo === 'sumar' ? (r && (r.partes || partesSiNoCambio(r))) || [{ n: corto, q: r ? r.q : null, u: r && r.u || 'g', p: m.p, c: m.c, f: m.f, k: m.k, fib: m.fib }] : [];
  const partes = viejas.concat(nuevas), suma = x => partes.reduce((a, y) => a + num(y[x]), 0), sinPeso = partes.some(x => !(x.q > 0) || x.u === 'ml');
  const id = nuevoRegistro({ n: p.modo === 'sumar' ? corto + ' + ' + nombre(nom) : nombre(nom), q: sinPeso ? null : suma('q'), u: sinPeso ? '' : 'g', src: c.deFoto ? 'foto' : 'ia', p: suma('p'), c: suma('c'), f: suma('f'), k: suma('k'), fib: suma('fib'), partes: partes.length > 1 ? partes : null });
  if (r) { const mapa = regMapa(); mapa[p.k.slice(1)] = Object.assign(mapa[id.slice(1)], { ts: r.ts }); delete mapa[id.slice(1)]; regGuardar(); }
  else prot[i] = id;
  COMIDA_IA = null; hap('ok'); cambiarProt();
  toast(p.modo === 'sumar' ? 'Agregado a ' + corto : 'Cambiado', '', { txt: 'Deshacer', fn: () => { asegurarProt(); if (diaComida() !== p.dia) return; if (antes) { regMapa()[p.k.slice(1)] = antes; regGuardar(); } else { const j = prot.indexOf(id); if (j > -1) prot[j] = p.k; } cambiarProt(); } });
}
