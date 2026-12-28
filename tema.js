// Apariencia: automático (la del celular), claro u oscuro, y el color de énfasis. Va en el <head>, antes de pintar: así no
// parpadea el otro tema. Es el único archivo, además del bloque LS de app.js, que lee localStorage (corre antes que app.js).
// Lo guardan Ajustes o el botón de la bienvenida: LS.set('gym_tema', 'auto' | 'claro' | 'oscuro') y LS.set('gym_color', '#RRGGBB').
const TEMA_COLOR = { claro: '#F5F5F6', oscuro: '#0F0F11' };
const TEMA_CEL = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function temaElegido() { try { return JSON.parse(localStorage.getItem('gym_tema')) || 'auto'; } catch (e) { return 'auto'; } }
function temaActual() { const t = temaElegido(); return t === 'claro' || t === 'oscuro' ? t : TEMA_CEL && TEMA_CEL.matches ? 'oscuro' : 'claro'; }

/* ----- Color de énfasis (v13.3): del que eliges salen los tonos de cada tema, siempre legibles ----- */
const COLOR_BASE = '#00AFF2';   // el de siempre: sus tonos están a mano en index.html
const esColor = h => /^#[0-9a-f]{6}$/i.test(String(h || ''));
function colorElegido() { try { const c = JSON.parse(localStorage.getItem('gym_color')); return esColor(c) ? c.toUpperCase() : COLOR_BASE; } catch (e) { return COLOR_BASE; } }
const colorRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const colorHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const colorMezcla = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);   // p = cuánto de b
const colorLuz = c => c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const colorContraste = (a, b) => { const x = colorLuz(a), y = colorLuz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Lo acerca a negro (tema claro) o a blanco (oscuro), lo mínimo, hasta que se distinga de todos esos fondos
function colorVisible(c, hacia, fondos, min) {
  for (let p = 0; p < 1; p += 0.02) { const x = colorMezcla(c, hacia, p).map(Math.round); if (fondos.every(f => colorContraste(x, f) >= min)) return x; }
  return hacia;
}
/** Las variables de color de un tema para un énfasis. @param {string} hex @param {string} tema @returns {Object<string, string>} */
function coloresDe(hex, tema) {
  const osc = tema === 'oscuro', blanco = [255, 255, 255], negro = [0, 0, 0], hacia = osc ? blanco : negro;
  const card = osc ? [24, 24, 27] : blanco, fondos = osc ? [card, [15, 15, 17], [38, 38, 43]] : [card, [245, 245, 246], [239, 239, 241]];
  const pri = colorVisible(colorRgb(hex), hacia, [card], 1.6), suave = colorMezcla(card, pri, osc ? 0.18 : 0.12).map(Math.round);
  const texto = colorVisible(pri, hacia, fondos.concat([suave]), 4.6);
  // Encima del color: el casi negro o el blanco, el que más se lea; en los tonos medios, negro puro
  const encima = [[15, 15, 17], blanco].sort((a, b) => colorContraste(pri, b) - colorContraste(pri, a))[0];
  const h = colorHex(pri), t = colorHex(texto), s = colorHex(suave);
  return { '--pri': h, '--pri-t': t, '--pri-2': colorHex(colorMezcla(pri, blanco, osc ? 0.36 : 0.2)), '--pri-weak': s, '--on-pri': colorHex(colorContraste(pri, encima) >= 4.5 ? encima : negro),
    '--cyan': t, '--cyan-weak': s, '--fig2': h, '--glow': 'rgba(' + pri.join(', ') + ', ' + (osc ? 0.2 : 0.16) + ')' };
}
function aplicarColor(hex) {
  const st = document.documentElement.style, v = coloresDe(hex, temaActual());
  Object.keys(v).forEach(k => hex.toUpperCase() === COLOR_BASE ? st.removeProperty(k) : st.setProperty(k, v[k]));
}
function aplicarTema() {
  const t = temaActual(), m = document.getElementById('temaColor');
  document.documentElement.dataset.tema = t;
  if (m) m.setAttribute('content', TEMA_COLOR[t]);
  aplicarColor(colorElegido());
}
aplicarTema();
if (TEMA_CEL && TEMA_CEL.addEventListener) TEMA_CEL.addEventListener('change', aplicarTema);
