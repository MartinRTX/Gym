// Compartir una rutina con otra persona (v13.9), empezada o por empezar. La rutina completa va dentro del link, después de "#":
// no se sube a ningún lado. Van los ejercicios (y su animación, si la hiciste con la IA); no van tus pesos ni tus registros.
// Se manda con el menú de compartir del teléfono: WhatsApp, Quick Share o, entre Pixel, juntando los dos teléfonos.
// Lo que llega es de otra persona: leerRutina() deja pasar solo lo que la app conoce, y nada se agrega sin que lo aceptes.
// (Parte de la app: se carga después de anim-ia.js; ver el orden en index.html)

const MAX_COMPARTE = 15, LARGO_LINK = 60000;
const deCatalogo = n => PLAN.CATALOGO.find(e => igualNombre(e.ejercicio, n));

/* ----- De la rutina al link y de regreso ----- */
const aB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deB64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// Pasa los bytes por el compresor del navegador; al abrir, con tope (un link chico podría inflarse a gigas)
async function porFlujo(u8, flujo, tope) {
  const lee = new Blob([u8]).stream().pipeThrough(flujo).getReader(), partes = []; let n = 0;
  for (;;) { const x = await lee.read(); if (x.done) break; n += x.value.length; if (n > tope) { lee.cancel().catch(() => {}); throw new Error('grande'); } partes.push(x.value); }
  const r = new Uint8Array(n); let y = 0; partes.forEach(p => { r.set(p, y); y += p.length; });
  return r;
}
// Un ejercicio del catálogo sin cambios va solo con su nombre; los tuyos y los que corregiste llevan su ficha
function ejParaMandar(name) {
  const ex = exDe(name), cat = deCatalogo(ex.ejercicio), f = fichaDeEj(ex), mov = LS.get('gym_anim_ej', {})[claveMov(ex.ejercicio)];
  const igual = cat && !ex.editado && cat.modalidad === ex.modalidad && cat.zonas[0].z === zonaDe(ex);
  if (igual && !mov) return cat.ejercicio;
  /** @type {any} */
  const o = { n: ex.ejercicio };
  if (!igual) Object.assign(o, { m: f.musculo, e: f.modalidad }, f.seg ? { s: 1 } : {}, f.ayuda ? { a: 1 } : {}, f.apoyo.length ? { p: f.apoyo } : {}, f.como ? { c: f.como.slice(0, 220) } : {});
  if (mov) o.v = mov;
  return o;
}
async function linkRutina(r) {
  const o = { v: 1, n: nombreRutina(r), t: r.tipo, e: r.ej.slice(0, MAX_COMPARTE).map(ejParaMandar) }, u8 = new TextEncoder().encode(JSON.stringify(o));
  let dato;
  try { dato = 'z' + aB64(await porFlujo(u8, new CompressionStream('deflate-raw'), LARGO_LINK)); } catch (e) { dato = 'j' + aB64(u8); }
  return location.origin + location.pathname.replace(/index\.html$/, '') + '#rutina=' + dato;
}
// Acepta el link completo, gymmb://rutina/… o el mensaje entero donde venía. Devuelve la rutina ya revisada
async function leerRutina(texto) {
  const m = /(?:#rutina=|gymmb:\/\/rutina\/)([zj])([\w-]{8,})/.exec(String(texto || '')), mal = () => new Error('Ese link no trae una rutina completa. Pide que te lo manden otra vez');
  if (!m || m[2].length > LARGO_LINK) throw mal();
  let o;
  try { const u8 = deB64(m[2]); o = JSON.parse(new TextDecoder().decode(m[1] === 'z' ? await porFlujo(u8, new DecompressionStream('deflate-raw'), LARGO_LINK) : u8)); } catch (e) { throw mal(); }
  const r = revisarRutina(o); if (!r) throw mal();
  r.id = m[1] + m[2];
  return r;
}
function revisarRutina(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.e)) return null;
  const txt = (v, n) => typeof v === 'string' ? v.replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '', M = PLAN.MUSCULOS, zonas = Object.keys(M).map(k => M[k][0]), l = [];
  o.e.slice(0, MAX_COMPARTE).forEach(x => {
    const nombre = txt(typeof x === 'string' ? x : x && x.n, 60); if (!nombre || l.some(y => igualNombre(y.nombre, nombre))) return;
    /** @type {any} */
    const e = { nombre: nombre }, cat = deCatalogo(nombre);
    if (typeof x === 'object') {
      const mov = ANIM.limpiarMovimiento(x.v); if (mov) e.mov = mov;
      if (Object.prototype.hasOwnProperty.call(M, x.m) && EQUIPOS_NUEVO.some(q => q[0] === x.e)) {
        const corp = x.e === 'Corporal';
        e.ficha = { nombre: nombre, musculo: x.m, modalidad: x.e, seg: !!x.s && corp, ayuda: !!x.a && !corp, apoyo: (Array.isArray(x.p) ? x.p : []).filter(z => zonas.includes(z)).slice(0, 4), como: txt(x.c, 220) };
      }
    }
    if (!e.ficha && cat) e.ficha = fichaDeCatalogo(cat);
    l.push(e);
  });
  return l.length ? { nombre: txt(o.n, 40) || 'Rutina', tipo: Object.prototype.hasOwnProperty.call(TIPOS_DIA, o.t) ? o.t : 'Full', ej: l } : null;
}
function fichaDeCatalogo(c) {
  const M = PLAN.MUSCULOS, z = c.zonas.map(x => x.z);
  return { nombre: c.ejercicio, musculo: Object.keys(M).find(k => M[k][0] === z[0]) || 'Pecho', modalidad: c.modalidad, seg: !!c.seg, ayuda: !!c.asistida, apoyo: z.slice(1), como: c.tecnica || '' };
}
const loTengo = n => DATA.exercises.find(e => igualNombre(e.ejercicio, n));

/* ----- Mandarla ----- */
let LINK_RUTINA = '';
async function compartirRutina() {
  const r = rutinaHoy(); if (!r || !r.ej.length) return toast('Agrega ejercicios antes de compartirla');
  hap('tecla');
  LINK_RUTINA = await linkRutina(r);   // desde ahora: el menú de compartir solo abre pegado al toque
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">Compartir rutina</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    html`<div class="co-que"><b>${nombreRutina(r)}</b><span>${plural(r.ej.length, 'ejercicio', 'ejercicios')}. No van tus pesos ni tus registros.</span></div>` +
    html`<button class="btn block" ${on('mandarRutina')}>Compartir</button><button class="btn ghost block" ${on('copiarRutina')}>Copiar link</button>` +
    html`<div class="co-como"><b>Entre dos Pixel</b><p>Toca Compartir y junta la parte de arriba de los dos teléfonos, con las pantallas hacia arriba, hasta que se iluminen. Funciona del Pixel 6 en adelante, con Android al día y NFC encendido.</p><b>Con cualquier teléfono</b><p>Toca Compartir y elige WhatsApp, Quick Share o la app que quieras.</p></div>`;
  abrirModal();
}
async function mandarRutina() {
  const titulo = 'Rutina de gym: ' + nombreRutina(rutinaHoy());
  // En el APK el navegador de adentro no tiene menú de compartir: lo abre Android
  if (NATIVO) { const x = await nativo('GymNativo', 'compartir', { texto: LINK_RUTINA, titulo: titulo }); if (x && x.ok) return; }
  else if (navigator.share) { try { await navigator.share({ title: titulo, url: LINK_RUTINA }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copiarTexto(LINK_RUTINA, NATIVO ? 'Link copiado. Para el menú de compartir, instala el APK más nuevo' : 'Link copiado');
}
function copiarRutina() { copiarTexto(LINK_RUTINA, 'Link copiado: pégalo donde quieras'); }

/* ----- Recibirla ----- */
/** @type {any} */
let RECIBE = null;   // { r: la rutina revisada, creando, error }
const compartidas = () => LS.get('gym_compartidas', []);
// Llegó un link (al abrir la página, desde otra app o pegado). Sin configurar todavía, espera a que termines
async function recibirRutina(texto) {
  let r;
  try { r = await leerRutina(texto); } catch (e) { return toast(e.message, 'error'); }
  LS.del('gym_rut_link');
  if (!DATA) LS.set('gym_rut_link', '#rutina=' + r.id);
  RECIBE = { r: r, creando: false, error: '' }; pintarRecibe();
}
function recibirPendiente() { const l = LS.get('gym_rut_link', ''); if (l && DATA) recibirRutina(l); }
const enNavegadorDelTelefono = () => !NATIVO && /Android/i.test(navigator.userAgent);
function pintarRecibe() {
  const R = RECIBE, r = R.r, nuevos = DATA ? r.ej.filter(e => !loTengo(e.nombre)) : [], hoyR = DATA && rutinaHoy(), guardada = compartidas().some(x => x.id === r.id);
  const fila = e => { const ex = DATA && loTengo(e.nombre), f = e.ficha, z = ex ? zonaDe(ex) : f ? PLAN.MUSCULOS[f.musculo][0] : '';
    return html`<div class="dia-fila">${musculoSvg([z])}<div class="txt"><b>${ex ? ex.ejercicio : e.nombre}</b><span>${!DATA || ex ? z : f ? 'Nuevo: se agrega a tus ejercicios' : 'No se puede agregar: actualiza la app'}</span></div></div>`; };
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">Te compartieron una rutina</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    html`<div class="co-que"><b>${r.nombre}</b><span>${plural(r.ej.length, 'ejercicio', 'ejercicios')}${nuevos.length ? ', ' + plural(nuevos.length, 'nuevo', 'nuevos') : ''}</span></div>` +
    (enNavegadorDelTelefono() ? html`<a class="btn block co-app" href="gymmb://rutina/${r.id}">Abrir en mi app Gym</a><p class="nv-nota">¿No se abre? Copia el link y en la app, en Entrenar, toca «Me compartieron una rutina».</p><button class="btn ghost block" ${on('copiarRecibida')}>Copiar link</button>` : '') +
    html`<div class="dia-lista co-lista">${r.ej.map(fila)}</div>${R.error ? html`<p class="nv-error" role="alert">${R.error}</p>` : ''}` +
    (!DATA ? html`<p class="nv-nota">Termina tu configuración y aquí mismo te aparece para usarla.</p><button class="btn block" ${on('cerrarModal')}>Seguir</button>`
      : html`<button class="btn block${enNavegadorDelTelefono() ? ' ghost' : ''}" ${on('usarRecibida')}${R.creando ? ' disabled' : ''}>${R.creando ? 'Agregando ejercicios…' : enNavegadorDelTelefono() ? 'Usarla hoy aquí' : 'Usarla hoy'}</button><button class="btn ghost block" ${guardada ? on('borrarRecibida') : on('guardarRecibida')}${R.creando ? ' disabled' : ''}>${guardada ? 'Borrarla de mis compartidas' : 'Guardarla para otro día'}</button>${
        hoyR && hoyR.ej.length ? html`<p class="nv-nota">La rutina que tienes hoy no se pierde: puedes volver a ella.</p>` : ''}`);
  const m = $('modal').classList; if (!m.contains('show') || !m.contains('completa')) abrirModal('completa');
}
function copiarRecibida() { copiarTexto(location.origin + location.pathname + '#rutina=' + RECIBE.r.id, 'Link copiado'); }
function anotarRecibida(r) { LS.set('gym_compartidas', [{ id: r.id, nombre: r.nombre, n: r.ej.length, k: hoy() }].concat(compartidas().filter(x => x.id !== r.id)).slice(0, 12)); }
function guardarRecibida() { anotarRecibida(RECIBE.r); cerrarModal(); hap('ok'); toast('Guardada. La encuentras en Entrenar'); pintarEntrenar(); }
function borrarRecibida() { const antes = compartidas(); LS.set('gym_compartidas', antes.filter(x => x.id !== RECIBE.r.id)); cerrarModal(); pintarEntrenar(); toast('Rutina borrada', '', { txt: 'Deshacer', fn: () => { LS.set('gym_compartidas', antes); pintarEntrenar(); } }); }
async function usarRecibida() {
  const R = RECIBE, r = R.r, faltan = r.ej.filter(e => !loTengo(e.nombre) && e.ficha);
  if (R.creando) return;
  R.creando = true; R.error = ''; if (faltan.length) pintarRecibe();
  try { for (const e of faltan) await crearEjercicio(e.ficha); }
  catch (err) { R.creando = false; R.error = err.message === 'tiempo' ? 'Tu hoja tardó mucho. Toca «Usarla hoy» otra vez (no se duplica).' : 'No se pudieron agregar los ejercicios: ' + err.message; return RECIBE === R && pintarRecibe(); }
  R.creando = false;
  const van = r.ej.map(e => { const ex = loTengo(e.nombre); if (ex && e.mov && !movDe(ex)) guardarMov(ex.ejercicio, e.mov); return ex && ex.name; }).filter(Boolean);
  if (!van.length) { R.error = 'Ninguno de sus ejercicios se pudo agregar. Actualiza la app.'; return pintarRecibe(); }
  if (FECHA) cambiarFecha(null);
  if (!flujoDia()) setAjuste('flujoDia', true);   // la rutina del día vive en la pantalla nueva de Entrenar
  anotarRecibida(r);
  const n = nuevaRutina(tipoDeLista(van), van, 'compartida', []);
  n.nombre = r.nombre; n.meta = van.length; guardarRutina(n);
  RECIBE = null; cerrarModal(); hap('ok'); verTab('Entrenar'); irPaso('rutina');
  if (faltan.length) toast(faltan.length === 1 ? 'Se agregó 1 ejercicio nuevo a los tuyos' : 'Se agregaron ' + faltan.length + ' ejercicios nuevos a los tuyos');
}
// En Entrenar, abajo: las que te han compartido y dónde pegar un link
function verCompartidas() {
  const l = compartidas();
  return html`<div class="co-guardadas">${l.length ? html`<h2 class="dia-h2">Te compartieron</h2><div class="dia-lista">${l.map(x => html`<button class="dia-fila co-fila" ${on('abrirCompartida', x.id)}><div class="txt"><b>${x.nombre}</b><span>${plural(x.n, 'ejercicio', 'ejercicios')}, ${diaCorto(x.k)}</span></div>${ICO_FLECHA}</button>`)}</div>` : ''}<button class="link dia-saltar" ${on('pegarRutina')}>Me compartieron una rutina</button></div>`;
}
function abrirCompartida(id) { hap('tecla'); recibirRutina('#rutina=' + id); }
function pegarRutina() {
  $('sheet').innerHTML = html`<div class="row between ajhead"><div class="t2">Me compartieron una rutina</div><button class="cerrar" ${on('cerrarModal')} aria-label="Cerrar">✕</button></div>` +
    html`<label class="nv-campo"><span>Pega aquí el link</span><textarea class="campo" id="coLink" rows="3" autocomplete="off" spellcheck="false" placeholder="El mensaje completo también sirve"></textarea></label><button class="btn block" ${on('leerPegada')}>Ver la rutina</button>`;
  abrirModal();
}
function leerPegada() { const t = $('coLink').value; if (!t.trim()) return toast('Pega el link que te mandaron'); recibirRutina(t); }
