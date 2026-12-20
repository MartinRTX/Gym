// Apariencia: automático (la del celular), claro u oscuro. Va en el <head>, antes de pintar: así no parpadea el otro tema.
// Es el único archivo, además del bloque LS de app.js, que lee localStorage (corre antes que app.js). La elección la guarda Ajustes
// o el botón de la bienvenida con LS.set('gym_tema', 'auto' | 'claro' | 'oscuro').
const TEMA_COLOR = { claro: '#F5F5F6', oscuro: '#0F0F11' };
const TEMA_CEL = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function temaElegido() { try { return JSON.parse(localStorage.getItem('gym_tema')) || 'auto'; } catch (e) { return 'auto'; } }
function temaActual() { const t = temaElegido(); return t === 'claro' || t === 'oscuro' ? t : TEMA_CEL && TEMA_CEL.matches ? 'oscuro' : 'claro'; }
function aplicarTema() {
  const t = temaActual(), m = document.getElementById('temaColor');
  document.documentElement.dataset.tema = t;
  if (m) m.setAttribute('content', TEMA_COLOR[t]);
}
aplicarTema();
if (TEMA_CEL && TEMA_CEL.addEventListener) TEMA_CEL.addEventListener('change', aplicarTema);
