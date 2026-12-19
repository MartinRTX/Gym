// Ilustraciones de la bienvenida: tu figura (el cuerpo del mapa muscular, que cambia con tus datos) y los dibujos de cada opción.
// Todo es SVG propio y usa los colores del tema (--fig, --fig2, --trazo, --coral).
// (Parte de la app: se carga después de garmin.js; ver el orden en index.html)

/* ----- Tu figura -----
   Se parte del contorno de ANAT (progreso.js) y cada punto se aleja o acerca al centro según la altura del cuerpo:
   o = { sexo: 'h' | 'm' | 'x', grasa: −0.3 (muy delgado) … 1.2 (muy pesado), fuerza: 0 … 1 (hombros y brazos) } */
const GRASA_FIG = [-0.3, 0.02, 0.38, 0.76, 1.15];   // las 5 figuras que se eligen
const grasaDeImc = imc => Math.max(-0.35, Math.min(1.3, (imc - 22) / 13));
function deformar(o) {
  const g = o.grasa || 0, m = o.fuerza || 0, mujer = o.sexo === 'm' ? 1 : o.sexo === 'x' ? 0.5 : 0;
  const campana = (y, centro, ancho) => Math.exp(-Math.pow((y - centro) / ancho, 2));
  const tronco = y => (y < 66 ? 0.16 * g : 0.2 * g) + 0.42 * g * campana(y, 182, 44) + 0.2 * g * campana(y, 250, 50) + 0.18 * m * campana(y, 100, 32)
    + mujer * (-0.1 * campana(y, 100, 34) - 0.13 * campana(y, 166, 26) + 0.1 * campana(y, 228, 30));
  const brazo = 0.45 * g + 0.3 * m - 0.14 * mujer;
  return (x, y) => {
    const d = 100 - x, T = 38, e = tronco(y);
    // Hasta el costado se estira el tronco; el brazo se recorre con él y engorda aparte
    const n = d <= T ? d * (1 + e) : T * (1 + e) + (d - T) * (1 + (y > 72 && y < 280 ? brazo : e));
    return [100 - n, y];
  };
}
const moverPath = (d, f) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => f(Number(x), Number(y)).map(v => v.toFixed(1)).join(','));
const ROPA = {
  short: 'M100,208 L65,208 C61,222 59,234 57,254 C57,262 57,268 58,276 L96,276 L98,256 L100,254 Z',
  top: 'M100,94 C92,94 86,90 82,80 L74,80 C73,90 69,100 65,108 C64,116 65,124 66,132 L100,134 Z',
  pelo: 'M100,7 C87,7 80,17 81,33 C84,29 86,25 90,22 C94,23 97,23 100,23 Z',
  larga: 'M100,5 C84,5 77,18 78,36 C78,52 76,62 80,70 C86,72 92,66 100,66 Z'
};
// Lo que más distingue un cuerpo de otro: músculos marcados con poca grasa, panza con mucha. Entre medias, piel lisa
const MARCAS = { pecho: 'M98,121 C89,127 76,125 68,114', abdomen: 'M98,143 L88,143 M98,159 L88,159 M98,175 L89,175 M84,134 C81,152 83,176 88,198 M100,128 L100,200',
  muslo: 'M84,272 C78,292 78,310 83,324', panza: 'M100,203 C86,206 70,200 64,186' };
function marcasFig(o, p) {
  const seco = Math.max(0, Math.min(1, (0.22 - (o.grasa || 0)) / 0.5)) * 0.75 + (o.fuerza || 0) * 0.15, panza = Math.max(0, Math.min(1, ((o.grasa || 0) - 0.3) / 0.5)) * 0.7, hombre = o.sexo === 'h';
  return html`${seco > 0.1 ? html`<g opacity="${seco.toFixed(2)}">${hombre ? p(MARCAS.pecho, 'fg-linea') : ''}${p(MARCAS.abdomen, 'fg-linea')}${p(MARCAS.muslo, 'fg-linea')}</g>` : ''}${
    panza > 0.1 ? html`<g opacity="${panza.toFixed(2)}">${hombre ? p(MARCAS.pecho, 'fg-linea') : ''}${p(MARCAS.panza, 'fg-linea')}</g>` : ''}`;
}
// Medio cuerpo y su espejo. extra: (mitad, deformación) → más piezas (zonas que se tocan)
function figura(o, extra) {
  const f = deformar(o), p = (d, c) => html`<path class="${c}" d="${moverPath(d, f)}"/>`;
  const lado = c => html`<g${c ? html` transform="matrix(-1 0 0 1 200 0)"` : ''}>${crudo(o.sexo === 'm' ? p(ROPA.larga, 'fg-pelo') : '')}${p(ANAT.sil, 'fg-piel')}${
    o.liso ? '' : html`${o.atras ? '' : marcasFig(o, p)}${p(ROPA.short, 'fg-ropa')}${o.sexo === 'h' ? '' : p(ROPA.top, 'fg-ropa')}${p(ROPA.pelo, 'fg-pelo')}`}${extra ? extra(f) : ''}</g>`;
  return html`${lado(false)}${lado(true)}`;
}
const figuraSvg = (o, clase, titulo) => html`<svg class="fig ${clase || ''}" viewBox="-18 2 236 440"${titulo ? html` role="img" aria-label="${titulo}"` : html` aria-hidden="true"`}>${figura(o)}</svg>`;

/* ----- Zonas que se tocan en el cuerpo ----- */
const ZONAS_META = { pecho: ['Pecho', ['Pecho superior', 'Pecho medio']], espalda: ['Espalda', ['Dorsal', 'Espalda media', 'Trapecio', 'Lumbar']],
  hombros: ['Hombros', ['Deltoide lateral', 'Deltoide frontal', 'Deltoide posterior']], brazos: ['Brazos', ['Bíceps', 'Tríceps', 'Antebrazo']],
  abdomen: ['Abdomen', ['Abdomen', 'Oblicuos']], gluteos: ['Glúteos', ['Glúteo', 'Glúteo medio']],
  piernas: ['Piernas', ['Cuádriceps', 'Isquiosurales', 'Aductores', 'Pantorrilla']] };
function cuerpoZonas(o, espalda, sel, accion) {
  const de = {}; Object.keys(ZONAS_META).forEach(k => ZONAS_META[k][1].forEach(x => { de[x] = k; }));
  const piezas = f => html`${ANAT[espalda ? 'espalda' : 'frente'].filter(x => de[x[0]]).map(x => html`<path class="fg-zona${sel.includes(de[x[0]]) ? ' on' : ''}" d="${moverPath(x[1], f)}" ${on(accion, de[x[0]])}/>`)}`;
  return html`<svg class="fig" viewBox="-18 2 236 440" role="img" aria-label="${espalda ? 'Espalda' : 'Frente'}">${figura(Object.assign({ liso: true }, o), piezas)}</svg>`;
}
// Un músculo de cerca, señalado en el cuerpo: [vista (1 = espalda), altura del centro, lado del recorte]
const RECORTES = { 'Pecho superior': [0, 106, 112], 'Pecho medio': [0, 110, 112], 'Deltoide frontal': [0, 104, 124], 'Deltoide lateral': [0, 104, 124], 'Deltoide posterior': [1, 104, 124], 'Tríceps': [1, 134, 130], 'Bíceps': [0, 134, 130],
  Antebrazo: [0, 196, 146], Dorsal: [1, 152, 124], 'Espalda media': [1, 112, 112], Trapecio: [1, 98, 112], Lumbar: [1, 188, 112], Abdomen: [0, 180, 124], Oblicuos: [0, 172, 116], 'Cuádriceps': [0, 284, 122], Isquiosurales: [1, 304, 112],
  'Glúteo': [1, 246, 108], 'Glúteo medio': [1, 230, 108], Aductores: [0, 270, 108], Pantorrilla: [1, 378, 110] };
const MUSCULO_YA = {};   // los dibujos se repiten mucho en las listas: se arman una vez
function musculoSvg(zonas) {
  const sexo = DATA && DATA.perfilPlan ? DATA.perfilPlan.sexo : 'x', k = sexo + zonas.join();
  if (MUSCULO_YA[k]) return MUSCULO_YA[k];
  const c = RECORTES[zonas[0]] || [0, 200, 400], l = zonas.includes('Pantorrilla') && zonas.length > 1 ? 240 : zonas.includes('Bíceps') && zonas.length > 1 ? 150 : c[2], cy = l === 240 ? 318 : c[1];
  const piezas = f => html`${ANAT[c[0] ? 'espalda' : 'frente'].filter(x => x[0]).map(x => html`<path class="fg-zona${zonas.includes(x[0]) ? ' on' : ''}" d="${moverPath(x[1], f)}"/>`)}`;
  return MUSCULO_YA[k] = html`<svg class="fig" viewBox="${100 - l / 2} ${cy - l / 2} ${l} ${l}" aria-hidden="true">${figura({ sexo: sexo === 'm' ? 'm' : 'h', grasa: 0, liso: true }, piezas)}</svg>`;
}
// Dónde duele: un punto por zona (en los dos lados si hay par). [nombre, vista, x, y, ¿par?]
const PUNTOS_DOLOR = { cuello: ['Cuello', 0, 100, 64, 0], hombro: ['Hombro', 0, 57, 92, 1], codo: ['Codo', 0, 48, 166, 1], muneca: ['Muñeca', 0, 36, 228, 1],
  espalda: ['Espalda baja', 1, 100, 190, 0], cadera: ['Cadera', 0, 70, 226, 1], rodilla: ['Rodilla', 0, 79, 336, 1], tobillo: ['Tobillo', 0, 79, 416, 1] };
function cuerpoDolor(o, atras, sel) {
  const f = deformar(o), punto = (k, x, y) => html`<g class="fg-punto${sel.includes(k) ? ' on' : ''}" ${on('bnMolestia', k)}><circle class="toque" cx="${x}" cy="${y}" r="21"/><circle cx="${x}" cy="${y}" r="8"/></g>`;
  return html`<svg class="fig" viewBox="-18 2 236 440" role="img" aria-label="${atras ? 'Espalda' : 'Frente'}">${figura(Object.assign({ atras: !!atras }, o))}${Object.keys(PUNTOS_DOLOR).filter(k => PUNTOS_DOLOR[k][1] === atras).map(k => {
    const q = PUNTOS_DOLOR[k], a = f(q[2], q[3]); return html`${punto(k, a[0], a[1])}${q[4] ? punto(k, 200 - a[0], a[1]) : ''}`; })}</svg>`;
}

/* ----- Dibujos de las opciones: personas de trazo grueso y objetos, en 120 × 96 ----- */
const DIB = (function () {
  const linea = (pts, w, c) => html`<polyline points="${pts}" fill="none" stroke="var(--${c || 'trazo'})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const cabeza = (x, y, r) => html`<circle cx="${x}" cy="${y}" r="${r || 8}" fill="var(--trazo)"/>`;
  const caja = (x, y, w, h, c, r) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r === undefined ? 2 : r}" fill="var(--${c})"/>`;
  const piso = html`<line x1="14" y1="92" x2="106" y2="92" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>`;
  const mancuerna = (x, y, e) => { e = e || 1; return html`${caja(x - 9 * e, y - 1.5 * e, 18 * e, 3 * e, 'trazo')}${caja(x - 12 * e, y - 7 * e, 6 * e, 14 * e, 'coral')}${caja(x + 6 * e, y - 7 * e, 6 * e, 14 * e, 'coral')}`; };
  // Barra vista de frente con n discos por lado
  const barra = (y, n, e) => { e = e || 1; const d = [[9, 34], [9, 34], [7, 26], [6, 18]].slice(0, n); let x = 24, h = html`${caja(6, y - 2, 108, 4, 'trazo')}`;
    d.forEach((q, i) => { const c = i % 2 ? 'fig2' : 'coral'; x -= i ? 0 : 0; h = html`${h}${caja(x - q[0], y - q[1] * e / 2, q[0] - 1, q[1] * e, c)}${caja(120 - x, y - q[1] * e / 2, q[0] - 1, q[1] * e, c)}`; x -= q[0]; }); return h; };
  const D = {
    musculo: html`${piso}${linea('60,40 60,60', 18)}${linea('57,62 50,90', 9)}${linea('63,62 70,90', 9)}${linea('52,38 34,42 33,24', 8)}${linea('68,38 86,42 87,24', 8)}${cabeza(60, 18)}${mancuerna(33, 18)}${mancuerna(87, 18)}`,
    grasa: html`${piso}<ellipse cx="60" cy="47" rx="34" ry="44" fill="none" stroke="var(--coral)" stroke-width="3.5"/>${linea('60,34 60,54', 15)}${linea('58,56 54,70 58,83', 8)}${linea('62,56 67,70 63,83', 8)}${linea('54,32 42,44 28,48', 7)}${linea('66,32 78,44 92,48', 7)}${cabeza(60, 15, 7.5)}`,
    fuerza: html`${piso}${barra(14, 2, 0.8)}${linea('60,40 60,58', 17)}${linea('55,60 42,72 44,90', 9)}${linea('65,60 78,72 76,90', 9)}${linea('54,38 42,30 42,16', 8)}${linea('66,38 78,30 78,16', 8)}${cabeza(60, 25, 7.5)}`,
    condicion: html`${piso}${linea('66,32 56,54', 15)}${linea('57,56 74,64 70,82', 9)}${linea('54,56 46,72 28,72', 9)}${linea('64,32 48,38 40,28', 7)}${linea('67,33 78,46 91,40', 7)}${cabeza(74, 16)}${linea('14,36 28,36', 3.5, 'coral')}${linea('8,48 30,48', 3.5, 'coral')}${linea('16,60 26,60', 3.5, 'coral')}`,
    exp0: barra(48, 1, 0.62), exp1: barra(48, 2, 1), exp2: html`${caja(6, 46, 108, 4, 'trazo')}${[0, 1, 2, 3].map(i => html`${caja(29 - i * 7, 22 + i * 3, 6, 52 - i * 6, i % 2 ? 'fig2' : 'coral')}${caja(85 + i * 7, 22 + i * 3, 6, 52 - i * 6, i % 2 ? 'fig2' : 'coral')}`)}`,
    eqc: html`${piso}${caja(24, 10, 5, 82, 'trazo')}${caja(58, 10, 5, 82, 'trazo')}${caja(24, 10, 39, 5, 'trazo')}${caja(12, 36, 63, 3.5, 'trazo')}${caja(13, 22, 7, 31, 'coral')}${caja(67, 22, 7, 31, 'coral')}${caja(96, 8, 5, 84, 'trazo')}${caja(80, 8, 21, 5, 'trazo')}${linea('83,12 83,50', 2, 'fig2')}${caja(76, 49, 14, 4, 'fig2')}${caja(90, 58, 17, 34, 'fig2', 3)}`,
    eqp: html`${piso}${linea('22,62 60,62', 9, 'fig2')}${linea('64,60 88,30', 9, 'fig2')}${linea('32,66 32,90', 5)}${linea('68,66 68,90', 5)}${mancuerna(98, 85, 0.9)}${mancuerna(48, 85, 0.9)}`,
    eqm: html`${piso}${mancuerna(40, 76, 2)}${mancuerna(82, 78, 1.6)}`,
    // El día (hoy.js): empujar, jalar, pierna, abdomen, todo el cuerpo y calentar
    push: html`${piso}${linea('44,38 42,60', 17)}${linea('44,62 56,74 54,90', 9)}${linea('41,62 32,76 26,90', 9)}${linea('48,38 62,46 78,40', 8)}${cabeza(48, 18)}${caja(79, 18, 8, 44, 'coral', 3)}${caja(88, 25, 5, 30, 'fig2', 2)}${linea('98,40 112,40', 3.5, 'coral')}${linea('106,33 113,40 106,47', 3.5, 'coral')}`,
    pull: html`${caja(16, 6, 70, 5, 'trazo')}${caja(16, 6, 5, 86, 'trazo')}${caja(81, 6, 5, 86, 'trazo')}${linea('51,42 51,58', 17)}${linea('48,62 45,76 37,86', 8)}${linea('54,62 57,76 49,86', 8)}${linea('46,40 33,32 35,12', 8)}${linea('56,40 69,32 67,12', 8)}${cabeza(51, 25, 7.5)}${linea('102,66 102,34', 3.5, 'coral')}${linea('95,42 102,34 109,42', 3.5, 'coral')}`,
    pierna: html`${piso}${linea('53,10 63,42', 25)}${linea('63,46 57,76', 15)}${linea('56,83 78,85', 11)}${linea('50,6 53,17', 28, 'fig2')}${linea('66,26 70,40', 7, 'coral')}${linea('55,55 53,67', 6, 'coral')}`,
    core: html`<path d="M30,10 C44,4 76,4 90,10 C92,26 84,40 82,52 C81,66 85,80 86,94 L34,94 C35,80 39,66 38,52 C36,40 28,26 30,10 Z" fill="var(--trazo)"/>${[0, 1, 2].map(i => html`${caja(46, 34 + i * 17, 13, 14, 'coral', 4)}${caja(61, 34 + i * 17, 13, 14, 'coral', 4)}`)}`,
    full: html`${piso}${linea('60,38 60,56', 18)}${linea('57,60 44,74 38,90', 9)}${linea('63,60 76,74 82,90', 9)}${linea('53,36 38,28 28,12', 8)}${linea('67,36 82,28 92,12', 8)}${cabeza(60, 17)}${linea('54,38 66,38', 5, 'coral')}${linea('49,69 44,75', 5, 'coral')}${linea('71,69 76,75', 5, 'coral')}${linea('38,27 34,20', 4.5, 'coral')}${linea('82,27 86,20', 4.5, 'coral')}`,
    cal_cardio: html`${piso}<circle cx="34" cy="74" r="15" fill="none" stroke="var(--fig2)" stroke-width="5"/><circle cx="84" cy="74" r="15" fill="none" stroke="var(--fig2)" stroke-width="5"/>${linea('34,74 48,52 76,52 84,74', 4, 'coral')}${linea('50,42 56,74', 4, 'coral')}${linea('50,38 66,26', 14)}${linea('51,42 66,54 60,74', 8)}${linea('67,28 82,40', 6)}${cabeza(73, 14, 8)}`,
    cal_marcha: html`${piso}${linea('58,32 58,54', 16)}${linea('55,58 54,74 54,90', 9)}${linea('61,57 78,60 76,78', 9)}${linea('53,32 40,44 48,54', 7)}${linea('63,32 76,38 82,26', 7)}${cabeza(59, 13)}${linea('94,74 94,56', 3.5, 'coral')}${linea('88,62 94,55 100,62', 3.5, 'coral')}`,
    cal_brazos: html`${piso}${linea('60,36 60,58', 16)}${linea('57,62 52,90', 9)}${linea('63,62 68,90', 9)}${linea('53,35 24,35', 7)}${linea('67,35 96,35', 7)}${cabeza(60, 17)}<circle cx="22" cy="35" r="13" fill="none" stroke="var(--coral)" stroke-width="3.5" stroke-dasharray="60 22"/><circle cx="98" cy="35" r="13" fill="none" stroke="var(--coral)" stroke-width="3.5" stroke-dasharray="60 22"/>`,
    cal_pared: html`${piso}${caja(92, 8, 7, 84, 'fig2')}${linea('64,36 52,58', 15)}${linea('50,62 40,76 32,90', 9)}${linea('66,34 78,42 90,34', 7)}${cabeza(72, 18)}${linea('50,24 34,24', 3.5, 'coral')}${linea('40,18 33,24 40,30', 3.5, 'coral')}`,
    cal_escapula: html`${linea('60,46 60,74', 42)}${linea('40,42 26,56 24,80', 10)}${linea('80,42 94,56 96,80', 10)}${cabeza(60, 14, 10)}${linea('44,42 53,62', 6, 'coral')}${linea('76,42 67,62', 6, 'coral')}`,
    cal_gato: html`${piso}${linea('32,56 44,42 60,38 76,44 84,54', 14)}${linea('34,58 34,88', 8)}${linea('82,58 82,74 98,88', 8)}${cabeza(21, 62, 8)}${linea('60,26 60,10', 3.5, 'coral')}${linea('54,16 60,9 66,16', 3.5, 'coral')}`,
    cal_sentadilla: html`${piso}${linea('60,34 48,56', 16)}${linea('48,60 70,62 64,88', 10)}${linea('61,34 84,36', 7)}${cabeza(66, 17)}${linea('26,40 26,60', 3.5, 'coral')}${linea('20,53 26,61 32,53', 3.5, 'coral')}`,
    cal_pierna: html`${piso}${linea('54,32 54,54', 16)}${linea('53,58 52,90', 9)}${linea('56,58 74,68 90,72', 9)}${linea('50,32 38,50', 7)}${linea('59,32 72,44', 7)}${cabeza(55, 14)}<path d="M72,88 Q90,88 100,64" fill="none" stroke="var(--coral)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="5 7"/>`,
    cal_cadera: html`${piso}${linea('60,30 60,50', 16)}${linea('57,58 46,74 44,90', 9)}${linea('63,58 74,74 76,90', 9)}${linea('53,32 40,42 50,54', 7)}${linea('67,32 80,42 70,54', 7)}${cabeza(60, 13)}<ellipse cx="60" cy="56" rx="32" ry="9" fill="none" stroke="var(--coral)" stroke-width="3.5" stroke-dasharray="96 34" stroke-linecap="round"/>`,
    cal_bicho: html`${piso}${linea('38,80 70,80', 15)}${linea('72,78 74,56 92,56', 9)}${linea('72,80 104,74', 8, 'coral')}${linea('42,76 42,48', 7)}${linea('38,76 14,62', 7, 'coral')}${cabeza(24, 80)}`,
    act0: html`${piso}${linea('46,36 46,62 70,62 70,88', 12)}${linea('47,38 58,50 76,48', 7)}${cabeza(48, 17)}${linea('34,40 34,66 34,90', 5, 'fig2')}${linea('34,70 58,70 58,90', 5, 'fig2')}${linea('74,54 108,54', 5, 'fig2')}${linea('102,54 102,90', 5, 'fig2')}${linea('90,50 98,30', 4, 'coral')}`,
    act1: html`${piso}${linea('60,36 59,58', 15)}${linea('59,60 70,74 76,90', 9)}${linea('58,60 52,76 42,89', 9)}${linea('58,36 48,48 46,60', 7)}${linea('62,36 72,48 82,52', 7)}${cabeza(62, 17)}`,
    act2: html`${piso}${linea('50,36 48,60', 16)}${linea('49,62 58,74 56,90', 9)}${linea('47,62 40,76 34,90', 9)}${linea('52,38 64,52 78,52', 8)}${cabeza(53, 17)}${caja(66, 26, 32, 28, 'coral', 3)}${caja(79, 26, 6, 28, 'fig2', 0)}`
  };
  return k => html`<svg class="dib" viewBox="0 0 120 96" aria-hidden="true">${D[k]}</svg>`;
})();
