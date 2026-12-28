// Ajustes › Color de énfasis: el cuadro con todos los colores, la barra de brillo y el código (v13.3)
// (Parte de la app: se carga después de ajustes.js; ver el orden en index.html. Los tonos de cada tema los saca tema.js)

/** Lo que hay en el selector: tono 0 a 360, saturación y brillo 0 a 1 (aparte del código: en negro no se pierde el tono) @type {any} */
let COL = null;
function hsvDeRgb(c) {
  const [r, g, b] = c.map(v => v / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max ? d / max : 0, v: max };
}
function rgbDeHsv(x) {
  const f = n => { const k = (n + x.h / 60) % 6; return Math.round(255 * (x.v - x.v * x.s * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return [f(5), f(3), f(1)];
}
function abrirColor() {
  COL = hsvDeRgb(colorRgb(colorElegido()));
  const num = (i, n) => html`<label><input id="clRgb${i}" class="cl-in num" type="number" inputmode="numeric" min="0" max="255" ${ev('change', 'colorNumero', VALOR, i)}><span>${n}</span></label>`;
  $('sheet').innerHTML = html`<div class="aj2"><div class="row between ajhead"><div class="t2">Color de énfasis</div><button class="cerrar" ${on('abrirAjustes')} aria-label="Volver a Ajustes">${ICO_ATRAS}</button></div>
    <p class="conf-nota">Botones, gráficas y lo que está elegido. Se guarda solo.</p>
    <div class="cl-zona"><div id="clCampo" class="cl-campo" role="slider" tabindex="0" aria-label="Color y acentuación" aria-valuemin="0" aria-valuemax="360"><i></i></div>
      <div id="clMuestra" class="cl-muestra" aria-hidden="true"></div>
      <div id="clBrillo" class="cl-brillo" role="slider" tabindex="0" aria-label="Brillo" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
    <div class="cl-nums"><label class="cl-cod"><input id="clHex" class="cl-in num" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" ${ev('change', 'colorCodigo', VALOR)}><span>Código</span></label>${num(0, 'Rojo')}${num(1, 'Verde')}${num(2, 'Azul')}</div>
    <div class="aj-lista cl-ej"><div class="t1">Así se ve</div><div class="cl-fila"><span class="cl-bt">Botón</span><span class="cl-tx">Texto con color</span><span class="cl-et">Etiqueta</span></div><div class="cl-barra"><i></i></div><small id="clNota"></small></div>
    <div class="acts"><button class="btn ghost" ${on('colorDeSiempre')}>Volver al azul de siempre</button></div></div>`;
  abrirModal('completa');
  arrastrarColor($('clCampo'), (x, y) => { COL.h = x * 360; COL.s = 1 - y; if (COL.v < 0.02) COL.v = 1; });   // en negro no se vería el cambio
  arrastrarColor($('clBrillo'), (x, y) => { COL.v = 1 - y; });
  const pasos = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }, tope = v => Math.max(0, Math.min(1, v));
  $('clCampo').onkeydown = e => { const p = pasos[e.key]; if (!p) return; e.preventDefault(); COL.h = Math.max(0, Math.min(360, COL.h + p[0] * 4)); COL.s = tope(COL.s + p[1] * 0.03); pintarColor(true); };
  $('clBrillo').onkeydown = e => { const p = pasos[e.key]; if (!p) return; e.preventDefault(); COL.v = tope(COL.v + (p[0] + p[1]) * 0.03); pintarColor(true); };
  pintarColor(false);
}
// Tocar o arrastrar: x, y de 0 a 1 dentro del cuadro. La app cambia mientras arrastras y se guarda al soltar
function arrastrarColor(el, poner) {
  let activo = false;
  const mover = e => { const r = el.getBoundingClientRect(), t = v => Math.max(0, Math.min(1, v)); poner(t((e.clientX - r.left) / r.width), t((e.clientY - r.top) / r.height)); pintarColor(false); };
  el.onpointerdown = e => { activo = true; try { el.setPointerCapture(e.pointerId); } catch (x) { /* sin captura también funciona */ } mover(e); };
  el.onpointermove = e => { if (activo) mover(e); };
  el.onpointerup = el.onpointercancel = () => { if (activo) { activo = false; pintarColor(true); } };
}
function pintarColor(guardar) {
  const c = rgbDeHsv(COL), hex = colorHex(c), campo = $('clCampo'), br = $('clBrillo');
  if (guardar) LS.set('gym_color', hex);
  aplicarColor(hex);
  if (!campo) return;
  const marca = campo.firstElementChild, tope = colorHex(rgbDeHsv({ h: COL.h, s: COL.s, v: 1 }));
  marca.style.left = COL.h / 3.6 + '%'; marca.style.top = (1 - COL.s) * 100 + '%'; marca.style.background = tope;
  br.firstElementChild.style.top = (1 - COL.v) * 100 + '%'; br.style.background = 'linear-gradient(' + tope + ', #000)';
  $('clMuestra').style.background = hex;
  campo.setAttribute('aria-valuenow', Math.round(COL.h)); campo.setAttribute('aria-valuetext', hex + ', acentuación ' + Math.round(COL.s * 100) + ' %');
  br.setAttribute('aria-valuenow', Math.round(COL.v * 100));
  $('clHex').value = hex; c.forEach((v, i) => { $('clRgb' + i).value = v; });
  // Si tal cual no se distinguiría del fondo, tema.js lo ajusta: se dice para que no parezca error
  const usado = coloresDe(hex, temaActual())['--pri'];
  $('clNota').textContent = usado === hex ? '' : 'Ese color casi no se distingue del fondo ' + temaActual() + ': la app usa ' + usado + '.';
}
// Escrito a mano: con o sin #, y también de 3 letras. Si no se entiende, regresa el que estaba
function colorCodigo(t) {
  let h = String(t || '').trim().replace(/^#?/, '#');
  if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + h.slice(1).split('').map(x => x + x).join('');
  if (!esColor(h)) { toast('Escribe un código como #00AFF2'); return pintarColor(false); }
  COL = hsvDeRgb(colorRgb(h)); pintarColor(true);
}
function colorNumero(t, i) {
  const c = rgbDeHsv(COL), n = Math.round(Number(t));
  if (String(t).trim() !== '' && isFinite(n)) c[i] = Math.max(0, Math.min(255, n));
  COL = hsvDeRgb(c); pintarColor(true);
}
function colorDeSiempre() { LS.del('gym_color'); COL = hsvDeRgb(colorRgb(COLOR_BASE)); pintarColor(false); hap('tecla'); }
