// Peso para empezar (v13.6): en un ejercicio que nunca has hecho, un rango para la primera serie según lo que ya levantas en otro
// parecido. Es una estimación y así se dice: nunca se llena sola, tú tocas «Usar», y puedes elegir de cuál ejercicio se calcula.
// Cómo sale: tu fuerza estimada en el que ya haces ÷ lo típico de ese ejercicio × lo típico del nuevo, con margen hacia abajo.
// (Pura matemática, probada en tests/peso-teorico.test.js. Lo que se ve está en peso-inicio.js)
(function (raiz) {
  /* Lo típico de cada movimiento con cada equipo, para compararlos entre sí (repetición máxima en kg de alguien intermedio). Sale de
     los estándares públicos de strengthlevel.com (dic 2026), redondeados; con ~ los que no publica y van calculados a la baja.
     Solo importa la relación entre dos números, no si tú llegas a ellos. B barra (con su peso), M una mancuerna, S Smith (sin su
     barra), P placas, D discos (los dos lados), C polea */
  const TIPICO = {
    pecho: { B: 97, M: 41, S: 80, P: 88, D: 80 /*~*/ }, inclinado: { B: 88, M: 38, S: 72 /*~*/, P: 78 /*~*/, D: 72 /*~*/ }, cerrado: { B: 93, S: 78 /*~*/ },
    aperturas: { M: 23, P: 85, C: 35 }, hombro: { B: 64, M: 31, S: 56 /*~*/, P: 73, D: 66 /*~*/ }, lateral: { M: 16, C: 15, P: 58 }, posterior: { P: 64, C: 46 },
    triceps: { C: 54, B: 42, P: 54 /*~*/ }, jalon: { C: 82, P: 82, D: 76 /*~*/ }, remo: { B: 86, M: 42, C: 84, P: 98, D: 81 }, biceps: { B: 45, M: 21, C: 49, P: 55 },
    sentadilla: { B: 130, S: 110, D: 150, M: 40 }, prensa: { D: 226, P: 170 }, unilateral: { M: 31 }, cuadriceps: { P: 97 }, femoral: { P: 80 },
    bisagra: { B: 122, M: 42, S: 105 /*~*/ }, muerto: { B: 154 }, gluteo: { B: 135, P: 115 /*~*/ }, pantorrilla: { P: 137, M: 40 }
  };
  // Si no hay del mismo movimiento, de cuáles sirve (del más parecido al menos)
  const PARECIDO = { pecho: ['inclinado', 'cerrado', 'hombro'], inclinado: ['pecho', 'hombro'], hombro: ['inclinado', 'pecho'], cerrado: ['pecho', 'inclinado'], triceps: ['cerrado', 'pecho'],
    aperturas: ['pecho', 'inclinado'], lateral: ['hombro'], posterior: ['remo'], jalon: ['remo'], remo: ['jalon'], biceps: ['remo', 'jalon'], sentadilla: ['prensa'], prensa: ['sentadilla'],
    unilateral: ['sentadilla', 'prensa'], cuadriceps: ['sentadilla', 'prensa'], femoral: ['bisagra'], bisagra: ['muerto', 'sentadilla'], muerto: ['bisagra', 'sentadilla'], gluteo: ['bisagra', 'sentadilla'] };
  // De esto no hay con qué compararlo: mejor nada que un número inventado
  const NADA = /asistid|landmine|push press|menton|nordico|muneca|invertid|patada|arana|paseo|granjero|fondos|pullover|brazos rectos|rotacion|frontales|elevacion frontal|peso muerto en maquina|una pierna.*(peso muerto|rumano)|(peso muerto|rumano).*una pierna|sissy|zancada lateral|sobre la cabeza|patines|inclinacion|entre las piernas|renegado|deslizamiento|en el piso|isometric|pared|salto/;
  /** @type {[RegExp, string][]} */
  const REGLAS = [
    [/pantorrilla/, 'pantorrilla'], [/curl femoral|femoral/, 'femoral'], [/bulgara|zancada|step.?up|subida al cajon|desplante/, 'unilateral'], [/prensa/, 'prensa'], [/sentadilla|hack/, 'sentadilla'],
    [/extension de (cuadriceps|pierna|rodilla)/, 'cuadriceps'], [/rumano|buenos dias/, 'bisagra'], [/peso muerto/, 'muerto'], [/hip thrust|puente de gluteo/, 'gluteo'],
    [/press cerrado/, 'cerrado'], [/triceps|press frances|rompecraneos/, 'triceps'], [/apertura(s)? inversa|pajaro|posterior|face pull/, 'posterior'], [/apertura|cruce|pec deck|contractor/, 'aperturas'],
    [/laterales|lateral/, 'lateral'], [/press.*(hombro|militar|arnold)|press z/, 'hombro'], [/press inclinado|press.*inclinad/, 'inclinado'], [/press.*(pecho|banca|declinado|plano)|press con mancuernas/, 'pecho'],
    [/jalon/, 'jalon'], [/remo/, 'remo'], [/curl|biceps/, 'biceps']
  ];
  // El mismo movimiento con un detalle que cambia cuánto se puede
  /** @type {[RegExp, number][]} */
  const DETALLE = [[/arnold/, 0.85], [/predicador|concentrado/, 0.95], [/martillo/, 1.1], [/curl inclinado/, 0.8], [/pecho apoyado/, 0.87], [/femoral acostado/, 0.79], [/sentadilla frontal/, 0.8], [/pantorrilla sentado/, 0.66], [/barra z/, 0.95],
    [/(inversas|pajaro).*polea/, 0.6], [/zercher|press z|rigidas|zottman|arrastrado|polea alta|talones elevados|cruzada con/, 0.75], [/agarre inverso/, 0.75], [/buenos dias/, 0.6], [/con pausa|deficit/, 0.9],
    [/press frances en polea/, 0.75], [/de espaldas a la polea|bayesiano|femoral de pie/, 0.48], [/pantorrilla a una pierna/, 0.6], [/pesa rusa/, 0.85]];
  const sinTilde = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const familiaDe = t => { if (NADA.test(t)) return ''; const r = REGLAS.find(x => x[0].test(t)); return r ? r[1] : ''; };
  const EQUIPO = { 'Barra': 'B', 'Barra fija': 'B', 'Mancuerna': 'M', 'Placas': 'P', 'Polea': 'C', 'Discos': 'D' };
  /** @type {[string, RegExp][]} */
  const DICE = [['M', /mancuerna/], ['P', /maquina/], ['C', /polea/], ['S', /smith/], ['B', /\bbarra\b/]];

  // ej = { ejercicio, variante, modalidad, howTo, inc, sinPeso, mult, barra }. Da la familia y lo típico según el equipo, o null si no se puede comparar
  function clasificar(ej) {
    if (ej.sinPeso || Number(ej.inc) < 0 || !EQUIPO[ej.modalidad]) return null;
    // «Por lado» pero la hoja no lo cuenta doble: con ese dato el cálculo saldría al doble
    if (/^por lado/i.test(ej.howTo || '') && !/placa|mancuerna/i.test(ej.howTo) && Number(ej.mult) !== 2) return null;
    const t = sinTilde(ej.ejercicio);
    let fam = familiaDe(t), dudoso = false;
    if (!fam && !NADA.test(t)) { fam = familiaDe(sinTilde(ej.variante)); dudoso = !!fam; }
    if (!fam) return null;
    const eq = ej.modalidad === 'Discos' && /smith/.test(t) ? 'S' : EQUIPO[ej.modalidad], lado = (eq === 'C' || eq === 'P' || eq === 'D') && /\bun[ao]? (brazo|mano|pierna)/.test(t) ? 0.48 : 1;
    const mod = DETALLE.reduce((a, d) => d[0].test(t) ? a * d[1] : a, lado), tip = e => TIPICO[fam][e] ? TIPICO[fam][e] * mod : 0;
    // «Press militar (máquina o mancuernas)»: no se sabe con cuál lo haces; se decide viendo cuánto cargas (ver nivelDe)
    const dice = / o /.test(t) && !(Number(ej.barra) > 0) ? DICE.filter(d => d[1].test(t) && tip(d[0])).map(d => d[0]) : [];
    if (!tip(eq) && !dice.length) return null;
    return { fam: fam, eq: tip(eq) ? eq : dice[0], opciones: dice.length > 1 ? dice : null, tip: tip, dudoso: dudoso };
  }
  const mediana = l => { const o = l.slice().sort((a, b) => a - b), n = o.length; return n ? (o[Math.floor((n - 1) / 2)] + o[Math.ceil((n - 1) / 2)]) / 2 : 0; };

  /* nuevo = el ejercicio; hechos = [{ ej, e1: tu fuerza estimada (carga real, lb), dias: hace cuánto, veces }].
     Da, del mejor al menos bueno, [{ ej, nivel: 'alta' | 'cerca' | 'media' | 'baja', e1: la que se te estima en el nuevo, bajo, alto: márgenes }] */
  function referencias(nuevo, hechos) {
    const N = clasificar(nuevo);
    if (!N) return [];
    const l = hechos.map(h => ({ h: h, c: h.e1 > 0 ? clasificar(h.ej) : null })).filter(x => x.c && x.h.ej.name !== nuevo.name);
    const nivel = mediana(l.filter(x => !x.c.opciones).map(x => x.h.e1 / x.c.tip(x.c.eq)));
    l.forEach(x => { if (x.c.opciones && nivel) x.c.eq = x.c.opciones.slice().sort((a, b) => Math.abs(Math.log(x.h.e1 / x.c.tip(a) / nivel)) - Math.abs(Math.log(x.h.e1 / x.c.tip(b) / nivel)))[0]; });
    const libre = (c) => c.eq === 'B' || (c.eq === 'M' && c.fam !== 'sentadilla'), PRESS = ['pecho', 'inclinado', 'cerrado'], cerca = PARECIDO[N.fam] || [];
    return l.map(x => {
      const mismo = x.c.fam === N.fam, k = cerca.indexOf(x.c.fam);
      if (!mismo && k < 0) return null;
      // Entre plano, inclinado y cerrado con peso libre se atina más que pasando por una máquina
      const dudoso = x.c.dudoso || N.dudoso, libres = libre(x.c) && libre(N), hermano = !mismo && !dudoso && libres && PRESS.includes(N.fam) && PRESS.includes(x.c.fam);
      const orden = hermano ? 1 : !mismo || dudoso ? 2 : libres ? 0 : 1, viejo = x.h.dias !== null && x.h.dias > 120;
      return { ej: x.h.ej, eq: x.c.eq, nivel: hermano ? 'cerca' : ['alta', 'media', 'baja'][orden], e1: x.h.e1 / x.c.tip(x.c.eq) * N.tip(N.eq) * (viejo ? 0.9 : 1), viejo: viejo,
        bajo: [0.92, 0.85, 0.7][orden], alto: [1, 1, 0.95][orden], pos: orden * 100 + (viejo ? 50 : 0) + (hermano ? k - 5 : mismo ? 0 : 10 + k) - Math.min(9, x.h.veces || 0) / 10 };
    }).filter(Boolean).sort((a, b) => a.pos - b.pos);
  }
  /* De la fuerza estimada al rango que se anota: abajo, para llegar al tope de reps y que te sobren 2; arriba, para el mínimo.
     p = { min, max, paso, unidad, mult, barra }. El peso va como se anota (por lado, una mancuerna…) y en lo que sí existe en el equipo */
  function rango(r, p) {
    const conv = p.unidad === 'kg' ? 2.2046 : 1, paso = Number(p.paso) || 2.5, anota = L => Math.floor((L - (Number(p.barra) || 0)) / (Number(p.mult) || 1) / conv / paso + 1e-9) * paso;
    const de = (reps, f) => r.e1 * f / (1 + (Number(reps) + 2) / 30), r2 = x => Math.round(x * 100) / 100, barra = Number(p.barra) > 0;
    const lo = Math.max(barra ? 0 : paso, anota(de(p.max, r.bajo))), hi = Math.max(lo + paso, anota(de(p.min, r.alto)));
    return { lo: r2(lo), hi: r2(hi), barraSola: barra && lo === 0 };
  }
  const API = { clasificar: clasificar, referencias: referencias, rango: rango };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else raiz.PESO_TEORICO = API;
})(this);
