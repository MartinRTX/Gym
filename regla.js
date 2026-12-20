// La regla para subir y bajar peso y repeticiones: se desliza, vibra en cada marca y el equipo dibujado cambia contigo.
// La usan la ventana de cada serie (teclado, en series.js) y la bienvenida (estatura y peso).
// (Parte de la app: se carga después de series.js; ver el orden en index.html)

// q = { min, max, paso, cada: marcas entre números, px: ancho de cada marca }
const redondo2 = v => Math.round(v * 100) / 100;
function cintaRegla(k, q) {
  const n = Math.round((q.max - q.min) / q.paso), marcas = [];
  // v12.5: en el peso salen las dos escalas, libras arriba y kilos abajo; la tuya en fuerte y la otra en gris
  const arr = q.u === 'lb' ? ' arr' : '';
  for (let i = 0; i <= n; i += q.cada) marcas.push(html`<i class="${arr}" style="left:${i * q.px}px">${redondo2(q.min + i * q.paso)}</i>`);
  if (q.u) {
    const o = otraU(q.u), f = o === 'lb' ? KG_A_LB : 1 / KG_A_LB, pxO = q.px / q.paso / f, cada = [1, 2, 2.5, 5, 10, 20, 25, 50, 100].find(s => s * pxO >= 46) || 100;
    for (let v = Math.ceil(q.min * f / cada) * cada; v <= q.max * f + 1e-6; v += cada) marcas.push(html`<u class="${o === 'lb' ? 'arr' : ''}" style="left:${Math.round((v / f - q.min) / q.paso * q.px * 10) / 10}px">${redondo2(v)}</u>`);
  }
  return html`<div class="rg${q.u ? ' dos' : ''}" data-rg="${k}" aria-hidden="true" style="--px:${q.px}px"><div class="rg-cinta" style="width:${n * q.px}px">${marcas}</div></div>`;
}
// El movimiento de pintar la pantalla o de escribir el número no cuenta: solo el dedo (o la inercia de tu dedo)
function ponerRegla(el, q, v) {
  el.quieta = Date.now() + 250;
  el.scrollLeft = (Math.max(q.min, Math.min(q.max, Number(v) || q.min)) - q.min) / q.paso * q.px;
}
function seguirRegla(el, q, leer, cambia) {
  let cuadro = 0;
  ponerRegla(el, q, leer());
  el.addEventListener('scroll', () => {
    if (cuadro || Date.now() < el.quieta) return;
    cuadro = requestAnimationFrame(() => {
      cuadro = 0;
      const v = redondo2(Math.max(q.min, Math.min(q.max, q.min + Math.round(el.scrollLeft / q.px) * q.paso))), antes = leer();
      if (antes !== '' && v === Number(antes)) return;
      hap(v > (Number(antes) || 0) ? 'sube' : 'baja');
      cambia(v);
    });
  }, { passive: true });
  // Al soltar, se acomoda justo en la marca
  el.addEventListener('scrollend', () => {
    const x = Math.round(el.scrollLeft / q.px) * q.px;
    if (Math.abs(x - el.scrollLeft) > 0.6) { el.quieta = Date.now() + 250; el.scrollTo({ left: x, behavior: 'smooth' }); }
  });
}
// El número brinca hacia arriba al subir y hacia abajo al bajar
function brincar(el, sube) { el.classList.remove('sube', 'baja'); void el.offsetWidth; el.classList.add(sube ? 'sube' : 'baja'); }

/* ----- Peso y repeticiones de una serie ----- */
// Las marcas van con el salto de tu equipo. Si tu peso no cae en una, la regla se recorre para que sí caiga
function reglaDe(ex, st, f, v) {
  const n = Number(v) || 0;
  if (f === 'r') {
    const seg = ex.sinPeso && ex.min >= 20, paso = seg ? 5 : 1, min = seg ? n % 5 : 0;
    return { min: min, max: seg ? min + 300 : 60, paso: paso, cada: seg ? 6 : 5, px: seg ? 14 : 22 };
  }
  const paso = pasoEj(ex, st) || 2.5, min = redondo2(n % paso), largo = Math.max(60, Math.ceil(n / paso) * 2);
  return { min: min < paso - 0.001 ? min : 0, max: Math.min(topeSerie(ex, st.unit, 'w'), redondo2((min < paso - 0.001 ? min : 0) + largo * paso)), paso: paso, cada: paso % 1.25 === 0 ? 4 : 5, px: 14, u: st.unit };   // números cerrados: 5, 10, 15…
}
function bloqueRegla(f, et, u, q) {
  return html`<div class="rg-bloque"><div class="rg-cab"><span>${et}</span><button class="rg-mas" ${on('kpPaso', f, -1)} aria-label="Bajar ${et.toLowerCase()}">−</button>` +
    html`<button class="rg-num num" id="kpN_${f}" ${on('kpElegir', f)} aria-label="Escribir ${et.toLowerCase()}"></button><button class="rg-mas" ${on('kpPaso', f, 1)} aria-label="Subir ${et.toLowerCase()}">+</button><small>${u}</small></div>${f === 'w' ? html`<div class="kp-eq num" id="kpEq"></div>` : ''}${cintaRegla(f, q)}</div>`;
}
function activarReglasSerie() {
  document.querySelectorAll('#kpSheet [data-rg]').forEach(x => {
    const el = /** @type {any} */ (x), f = el.dataset.rg;
    seguirRegla(el, KP.q[f], () => KP ? KP.v[f] : '', v => kpRegla(f, v));
  });
}
function kpRegla(f, v) {
  if (!KP || !KP.v) return;
  const antes = Number(KP.v[f]) || 0;
  KP.f = f; KP.val = String(v); KP.v[f] = KP.val; KP.nuevo = true;
  kpPintar();
  brincar($('kpN_' + f), v > antes);
  if (f === 'r') { const d = document.querySelector('#kpDib svg'); if (d) { d.classList.remove('rep'); void d.getBoundingClientRect(); d.classList.add('rep'); } }
}
function kpPaso(f, d) {
  const q = KP.q[f], v = redondo2(Math.max(0, Math.min(q.max, (Number(KP.v[f]) || 0) + d * q.paso)));
  if (v === Number(KP.v[f]) && KP.v[f] !== '') return;
  hap(d > 0 ? 'sube' : 'baja'); kpRegla(f, v);
  ponerRegla(document.querySelector('#kpSheet [data-rg="' + f + '"]'), q, v);
}
// Tocar el número abre las teclas, para escribirlo
function kpElegir(f) { KP.f = f; KP.val = KP.v[f]; KP.nuevo = true; KP.teclas = true; kpPintar(); }
function kpVerTeclas() {
  KP.teclas = !KP.teclas; KP.nuevo = true; kpPintar();
  if (KP.teclas) return;
  // De vuelta a la regla: se rehace con lo que escribiste, para que lo señale
  const ex = exDe(KP.name), st = state[KP.name];
  ['w', 'r'].forEach(f => {
    const el = document.querySelector('#kpSheet [data-rg="' + f + '"]');
    if (!el) return;
    KP.q[f] = reglaDe(ex, st, f, KP.v[f]); el.outerHTML = html`${cintaRegla(f, KP.q[f])}`;
  });
  activarReglasSerie();
}

/* ----- El equipo: discos que entran a la barra, mancuerna que crece o placas que suben ----- */
let DIB_ANTES = 0;
function dibPeso(ex, w, unit) {
  const r = (x, y, a, h, c, rx, cls) => html`<rect x="${x}" y="${y}" width="${a}" height="${h}" rx="${rx}" fill="var(--${c})"${cls ? html` class="${cls}"` : ''}/>`;
  const kg = unit === 'kg' ? w : w / 2.2046, m = ex.modalidad || '';
  let d;
  if (ex.mult === 2) {
    // Los discos de un lado, del más grande al más chico; si no sale exacto, los que más se acercan
    const l = []; let resto = w;
    (PLATOS[unit] || PLATOS.lb).forEach(p => { while (resto >= p - 0.001 && l.length < 9) { l.push(p); resto = redondo2(resto - p); } });
    const maxP = (PLATOS[unit] || PLATOS.lb)[0], nuevos = Math.max(0, l.length - DIB_ANTES);
    DIB_ANTES = l.length;
    d = html`${r(10, 47, 300, 6, 'trazo', 3)}${r(112, 42, 6, 16, 'trazo', 2)}${r(202, 42, 6, 16, 'trazo', 2)}${l.map((p, i) => {
      const alto = 30 + 56 * Math.sqrt(p / maxP), c = i % 2 ? 'fig2' : 'coral', cls = i >= l.length - nuevos ? 'entra' : '';
      return html`${r(102 - i * 11, 50 - alto / 2, 9, alto, c, 3, cls)}${r(209 + i * 11, 50 - alto / 2, 9, alto, c, 3, cls)}`; })}`;
  } else if (/mancuerna|barra fija/i.test(m)) {
    const h = Math.min(86, 26 + kg * 1.3), a = Math.min(34, 13 + kg * 0.45);
    d = html`${r(120, 44, 80, 12, 'trazo', 5)}${r(120 - a, 50 - h / 2, a, h, 'coral', 5)}${r(200, 50 - h / 2, a, h, 'coral', 5)}${r(112 - a, 50 - h * 0.36, 9, h * 0.72, 'fig2', 3)}${r(199 + a, 50 - h * 0.36, 9, h * 0.72, 'fig2', 3)}`;
  } else {
    // Torre de placas: las que cargas se encienden y suben
    const tope = Math.max(60, KP && KP.q && KP.q.w ? (unit === 'kg' ? 100 : 220) : 100, w), n = 11, van = w ? Math.max(1, Math.ceil(w / tope * n)) : 0;
    d = html`${r(106, 4, 108, 5, 'trazo', 2)}${r(108, 4, 5, 94, 'trazo', 2)}${r(207, 4, 5, 94, 'trazo', 2)}${r(158, 6, 4, 18, 'trazo', 1)}${
      Array.from({ length: n }, (_, i) => r(120, (i < van ? 14 : 20) + i * 7, 80, 5.4, i < van ? (i === van - 1 ? 'coral' : 'fig2') : 'line', 1.5, i < van ? 'placa' : ''))}`;
  }
  return html`<svg viewBox="0 0 320 100" aria-hidden="true">${d}</svg>`;
}
// Sin peso: un punto por repetición (o el reloj, si son segundos)
function dibReps(n, seg) {
  if (seg) {
    const a = Math.min(0.999, n / 120) * 2 * Math.PI, x = 160 + 40 * Math.sin(a), y = 50 - 40 * Math.cos(a);
    return html`<svg viewBox="0 0 320 100" aria-hidden="true"><circle cx="160" cy="50" r="40" fill="none" stroke="var(--line)" stroke-width="10"/><path d="M160,10 A40,40 0 ${n > 60 ? 1 : 0} 1 ${x.toFixed(1)},${y.toFixed(1)}" fill="none" stroke="var(--coral)" stroke-width="10" stroke-linecap="round"/></svg>`;
  }
  return html`<svg viewBox="0 0 320 100" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => html`<circle cx="${25 + i % 10 * 30}" cy="${20 + Math.floor(i / 10) * 30}" r="9" fill="var(--${i < n ? 'coral' : 'line'})"/>`)}</svg>`;
}
