/* ===================== El entrenador: metas y rutina con tus respuestas iniciales =====================
   Cálculo puro (sin pantalla ni internet): lo usa bienvenida.js y local.js, y lo prueba tests/plan.test.js.

   perfil = { objetivo: 'musculo' | 'grasa' | 'fuerza' | 'condicion', nombre, edad, sexo: 'h' | 'm' | 'x', talla (cm), peso (kg),
              cuerpo: 0–4 y meta: 0–4 (figuras, de la más delgada a la más pesada), pesoMeta (kg), zonas: [grupos por mejorar],
              exp: 0 | 1 | 2, dias: [0 = domingo … 6 = sábado], min (por sesión), equipo: 'c' | 'p' | 'm',
              molestias: [zonas que duelen], medico: true si hay una condición que un médico debe revisar, actividad: 0 | 1 | 2 }

   De dónde salen los números: calorías en reposo con Mifflin-St Jeor × actividad + lo que gastas en el gym; bajar ~0.6 % del peso
   por semana y subir ~0.1–0.25 %; proteína 1.6–2 g por kilo (con sobrepeso, por kilo de un peso de referencia). Son estimaciones. */
(function (raiz) {
  // % de grasa aproximado de cada figura
  const GRASA = { h: [11, 16, 22, 29, 36], m: [19, 24, 30, 36, 43], x: [15, 20, 26, 32, 40] };
  const redondo = (x, p) => Math.round(x / p) * p;
  const imc = p => p.peso / Math.pow(p.talla / 100, 2);
  const pesoMinimo = talla => Math.ceil(18.5 * Math.pow(talla / 100, 2));          // IMC 18.5: abajo de eso ya no es saludable
  const menor = p => Number(p.edad) < 18;

  // Cuánto pesarías con la figura que elegiste: misma masa magra (con un poco más de músculo si ese es tu objetivo) y su % de grasa
  function pesoSugerido(p) {
    const g = GRASA[p.sexo] || GRASA.x, magra = p.peso * (1 - g[p.cuerpo] / 100);
    const extra = p.objetivo === 'musculo' ? [0.05, 0.035, 0.02][p.exp || 0] : p.objetivo === 'fuerza' ? 0.02 : 0;
    return Math.max(pesoMinimo(p.talla), Math.round(magra * (1 + extra) / (1 - g[p.meta] / 100)));
  }

  function metas(p) {
    const reposo = 10 * p.peso + 6.25 * p.talla - 5 * p.edad + (p.sexo === 'h' ? 5 : p.sexo === 'm' ? -161 : -78);
    const gasto = reposo * [1.3, 1.45, 1.65][p.actividad || 0] + p.dias.length * p.min * p.peso * 0.06 / 7;
    const dif = (Number(p.pesoMeta) || p.peso) - p.peso, cuidado = menor(p) || !!p.medico;
    let k = gasto, porque = 'Comes lo que gastas';
    if (cuidado) porque = menor(p) ? 'Sin recortar: todavía estás creciendo' : 'Sin recortar hasta que tu médico te revise';
    else if (dif <= -1) { k = gasto - Math.min(gasto * 0.22, p.peso * 0.006 * 7700 / 7); porque = p.objetivo === 'musculo' || p.objetivo === 'fuerza' ? 'Menos de lo que gastas: primero bajas grasa sin perder músculo' : 'Menos de lo que gastas, para bajar grasa'; }
    else if (dif >= 1) { k = gasto + p.peso * [0.0025, 0.0018, 0.001][p.exp || 0] * 7700 / 7; porque = 'Un poco más de lo que gastas, para subir músculo'; }
    else if (p.objetivo === 'grasa') { k = gasto * 0.92; porque = 'Un poco menos de lo que gastas'; }
    else if (p.objetivo === 'musculo') { k = gasto * 1.04; porque = 'Un poco más de lo que gastas'; }
    k = redondo(Math.max(k, reposo, p.sexo === 'h' ? 1500 : 1200), 50);
    const ref = Math.min(p.peso, 27 * Math.pow(p.talla / 100, 2));
    const prot = redondo(ref * ({ grasa: 2, musculo: 1.8, fuerza: 1.8 }[p.objetivo] || 1.6), 5);
    const f = Math.round(ref * 0.8), c = Math.max(100, redondo((k - prot * 4 - f * 9) / 4, 5));
    // Semanas para llegar, con las calorías que de verdad te tocan (si el piso recortó el déficit, tarda más)
    const porSemana = (k - gasto) * 7 / 7700;
    const semanas = !cuidado && Math.abs(dif) >= 1 && porSemana * dif > 0 ? Math.max(1, Math.ceil(dif / porSemana)) : null;
    const total = p.dias.length * 4;
    return { k: k, p: prot, c: c, f: f, fib: Math.round(k / 1000 * 14), gasto: redondo(gasto, 50), porque: porque, dif: Math.round(dif * 10) / 10,
      porSemana: Math.round(Math.abs(porSemana) * 100) / 100, semanas: semanas, mes: { total: total, meta: Math.ceil(total * 0.85) } };
  }

  /* ----- v13.2: ¿vas como pide tu objetivo? (objetivo.js lo muestra). p.peso es el de hoy ----- */
  const piso = p => Math.max(10 * p.peso + 6.25 * p.talla - 5 * p.edad + (p.sexo === 'h' ? 5 : p.sexo === 'm' ? -161 : -78), p.sexo === 'h' ? 1500 : 1200);
  // Hacia dónde debe ir tu peso y qué tan rápido (% de tu peso por semana). Las mismas reglas con que metas() elige tus calorías
  function rumbo(p) {
    const dif = (Number(p.pesoMeta) || p.peso) - p.peso;
    if (menor(p) || p.medico) return { id: 'cuidado', ideal: null, meta: false };
    if (dif <= -1) return { id: 'bajar', ideal: [-0.7, -0.25], meta: false };
    if (dif >= 1) return { id: 'subir', ideal: [[0.1, 0.35], [0.08, 0.3], [0.05, 0.2]][p.exp || 0], meta: false };
    return p.objetivo === 'grasa' ? { id: 'bajar', ideal: [-0.5, -0.1], meta: true } : p.objetivo === 'musculo' ? { id: 'subir', ideal: [0, 0.25], meta: true } : { id: 'mantener', ideal: [-0.2, 0.2], meta: true };
  }
  // La recta que mejor pasa por tus pesajes: un día de agua o de sal no la mueve. l = [{ k: 'aaaa-mm-dd', v: kg }]
  function tendencia(l) {
    const d = l.map(x => ({ t: Date.parse(x.k + 'T12:00:00Z') / 864e5, v: x.v })), n = d.length;
    if (n < 6 || Math.max.apply(null, d.map(x => x.t)) - Math.min.apply(null, d.map(x => x.t)) < 10) return null;
    const mt = d.reduce((a, x) => a + x.t, 0) / n, mv = d.reduce((a, x) => a + x.v, 0) / n, den = d.reduce((a, x) => a + (x.t - mt) * (x.t - mt), 0);
    const kg = d.reduce((a, x) => a + (x.t - mt) * (x.v - mv), 0) / den * 7;
    return { kg: Math.round(kg * 100) / 100, pct: Math.round(kg / mv * 10000) / 100, n: n };
  }
  // o = { perfil, peso, pct, k (tu meta), kcal y dias (lo que de verdad anotaste), bajaCintura } → { k, txt }. Cambia de 100 a 150 kcal, nunca de golpe
  function ajusteKcal(o) {
    const p = Object.assign({}, o.perfil, { peso: o.peso }), r = rumbo(p), igual = txt => ({ k: o.k, txt: txt || '' });
    if (!r.ideal || (o.pct >= r.ideal[0] && o.pct <= r.ideal[1])) return igual();
    const mas = o.pct < r.ideal[0], num = x => Math.round(x).toLocaleString('es-MX'), va = o.pct > 0.05 ? 'subió ' + o.pct + ' %' : o.pct < -0.05 ? 'bajó ' + -o.pct + ' %' : 'no se movió';
    const como = 'Tu peso ' + va + (va === 'no se movió' ? '' : ' por semana') + ' y ' + { bajar: 'buscas bajar', subir: 'buscas subir', mantener: 'buscas mantenerte' }[r.id];
    if (r.id === 'bajar' && !mas && o.bajaCintura) return igual();   // la cintura baja: vas bien
    if (o.dias < 5) return igual(como + '. Para saber si toca cambiar tus calorías, anota todo lo que comes al menos 5 días.');
    if (!mas && o.kcal > o.k * 1.07) return igual(como + ', pero comes unas ' + num(o.kcal) + ' kcal al día y tu meta es ' + num(o.k) + '. Primero acércate a ella.');
    if (mas && o.kcal < o.k * 0.93) return igual(como + ', pero comes unas ' + num(o.kcal) + ' kcal al día y tu meta es ' + num(o.k) + '. Primero llega a ella.');
    const falta = Math.abs((r.ideal[0] + r.ideal[1]) / 2 - o.pct) / 100 * o.peso * 1100, base = metas(p).k;
    let k = redondo(o.k + (mas ? 1 : -1) * Math.min(150, Math.max(100, redondo(falta, 50))), 50);
    k = Math.max(redondo(piso(p) + 24.9, 50), base - 500, Math.min(base + 500, k));   // ni abajo de lo que gasta tu cuerpo en reposo, ni lejos de tu plan
    if ((mas && k <= o.k) || (!mas && k >= o.k)) return igual(como + ', pero tus calorías ya están en el límite de tu plan. ' + (mas ? 'Revisa que anotes todo.' : 'Mejor camina más y revisa que anotes todo; no conviene comer menos.'));
    return { k: k, txt: como + ', aunque comes cerca de tu meta. Por eso van ' + num(Math.abs(k - o.k)) + ' kcal ' + (mas ? 'más' : 'menos') + ' al día.' };
  }
  // Sin mejorar en sus últimas 3 sesiones (la regla del script de la hoja). Si estás bajando de peso, mantener ya es ganar: solo cuenta si perdió más de 3 %
  function estancados(l, dia, bajando) {
    const ms = k => Date.parse(k + 'T12:00:00Z'), vistos = {}, lista = []; let n = 0;
    l.forEach(e => {
      const h = (e.hist || []).filter(x => x.e1 > 0);
      if (vistos[e.ejercicio] || !(e.inc > 0) || h.length < 5 || !h[h.length - 1].k || (ms(dia) - ms(h[h.length - 1].k)) / 864e5 > 14) return;
      vistos[e.ejercicio] = true; n++;
      const max = q => Math.max.apply(null, q.map(x => x.e1)), antes = max(h.slice(0, -3)), ahora = max(h.slice(-3));
      if (bajando ? ahora < antes * 0.97 : ahora <= antes) lista.push({ ejercicio: e.ejercicio, name: e.name });
    });
    return { candidatos: n, lista: lista };
  }

  /* ----- Ejercicios. eq: dónde se puede (c gimnasio completo, p pequeño, m mancuernas en casa); niv: 1 = pide técnica;
     ev: con qué molestia se cambia por otro. Pesos en kg; paso = el salto del equipo; barra en lb (45 lb ≈ 20 kg) ----- */
  const E = (ejercicio, tipo, musculo, modalidad, eq, zonas, o) => Object.assign({ ejercicio: ejercicio, tipo: tipo, musculo: musculo, modalidad: modalidad, eq: eq,
    zonas: zonas, niv: 0, ev: [] }, { Barra: { step: 1.25, mult: 2, barra: 45, howTo: 'Por lado, sin la barra' }, Mancuerna: { step: 2, howTo: 'Una mancuerna' },
    Placas: { step: 5, howTo: 'Placa de la máquina' }, Polea: { step: 5, howTo: 'Placa de la máquina' }, Discos: { step: 2.5, mult: 2, howTo: 'Por lado' },
    Corporal: { step: 1, sinPeso: true, howTo: '' } }[modalidad], o || {});
  const L = (a, b, c, d, e, f, o) => E(a, b, c, d, e, f, Object.assign({ lib: true }, o));
  const z = (a, b) => a.map(x => ({ z: x, w: 1 })).concat((b || []).map(x => ({ z: x, w: 0.5 })));
  const CATALOGO = [
    E('Press de banca con barra', 'empuje', 'Pecho', 'Barra', 'c', z(['Pecho medio'], ['Tríceps', 'Deltoide frontal']), { niv: 1, ev: ['hombro', 'muneca'] }),
    E('Press de pecho en máquina', 'empuje', 'Pecho', 'Placas', 'cp', z(['Pecho medio'], ['Tríceps', 'Deltoide frontal'])),
    E('Press de pecho con mancuernas', 'empuje', 'Pecho', 'Mancuerna', 'cp', z(['Pecho medio'], ['Tríceps', 'Deltoide frontal']), { ev: ['hombro'] }),
    E('Press de pecho en el piso con mancuernas', 'empuje', 'Pecho', 'Mancuerna', 'm', z(['Pecho medio'], ['Tríceps'])),
    E('Press inclinado con mancuernas', 'inclinado', 'Pecho', 'Mancuerna', 'cp', z(['Pecho superior'], ['Deltoide frontal', 'Tríceps']), { ev: ['hombro'] }),
    E('Press inclinado en máquina', 'inclinado', 'Pecho', 'Placas', 'c', z(['Pecho superior'], ['Deltoide frontal', 'Tríceps'])),
    E('Aperturas en máquina', 'aperturas', 'Pecho', 'Placas', 'c', z(['Pecho medio']), { ev: ['hombro'] }),
    E('Press de hombro con mancuernas', 'hombro', 'Hombro', 'Mancuerna', 'cpm', z(['Deltoide frontal'], ['Tríceps', 'Deltoide lateral']), { ev: ['hombro', 'cuello', 'espalda'] }),
    E('Press de hombro en máquina', 'hombro', 'Hombro', 'Placas', 'c', z(['Deltoide frontal'], ['Tríceps', 'Deltoide lateral']), { ev: ['hombro', 'cuello'] }),
    E('Elevaciones laterales con mancuernas', 'lateral', 'Hombro', 'Mancuerna', 'cpm', z(['Deltoide lateral'])),
    E('Elevaciones laterales en polea', 'lateral', 'Hombro', 'Polea', 'c', z(['Deltoide lateral'])),
    E('Pájaros en máquina', 'posterior', 'Hombro', 'Placas', 'c', z(['Deltoide posterior']), { sinAnim: true }),
    E('Face pull', 'posterior', 'Hombro', 'Polea', 'cp', z(['Deltoide posterior'], ['Trapecio']), { sinAnim: true }),
    E('Pájaros con mancuernas', 'posterior', 'Hombro', 'Mancuerna', 'pm', z(['Deltoide posterior']), { ev: ['espalda'], sinAnim: true }),
    E('Jalón al pecho', 'jalon', 'Espalda', 'Polea', 'cp', z(['Dorsal'], ['Bíceps'])),
    E('Dominadas asistidas', 'jalon', 'Espalda', 'Placas', 'c', z(['Dorsal'], ['Bíceps']), { asistida: true, howTo: 'Asistencia de la máquina', ev: ['hombro', 'codo'] }),
    E('Pullover con mancuerna', 'jalon', 'Espalda', 'Mancuerna', 'm', z(['Dorsal']), { ev: ['hombro'] }),
    E('Remo sentado en polea', 'remo', 'Espalda', 'Polea', 'cp', z(['Espalda media'], ['Dorsal', 'Bíceps'])),
    E('Remo con pecho apoyado en banco inclinado', 'remo', 'Espalda', 'Mancuerna', 'cp', z(['Espalda media'], ['Dorsal', 'Bíceps'])),
    E('Remo con mancuerna, una mano apoyada', 'remo', 'Espalda', 'Mancuerna', 'pm', z(['Espalda media'], ['Dorsal', 'Bíceps'])),
    E('Sentadilla con barra', 'sentadilla', 'Cuádriceps', 'Barra', 'c', z(['Cuádriceps'], ['Glúteo']), { niv: 1, ev: ['rodilla', 'espalda', 'cadera', 'hombro', 'tobillo'] }),
    E('Prensa', 'sentadilla', 'Cuádriceps', 'Discos', 'c', z(['Cuádriceps'], ['Glúteo']), { ev: ['rodilla', 'cadera'] }),
    E('Sentadilla goblet con mancuerna', 'sentadilla', 'Cuádriceps', 'Mancuerna', 'pm', z(['Cuádriceps'], ['Glúteo']), { ev: ['rodilla', 'cadera', 'tobillo'] }),
    E('Peso muerto rumano con barra', 'bisagra', 'Femoral y glúteo', 'Barra', 'c', z(['Isquiosurales'], ['Glúteo', 'Lumbar']), { niv: 1, ev: ['espalda'] }),
    E('Peso muerto rumano con mancuernas', 'bisagra', 'Femoral y glúteo', 'Mancuerna', 'cpm', z(['Isquiosurales'], ['Glúteo', 'Lumbar']), { ev: ['espalda'] }),
    E('Hip thrust con barra', 'gluteo', 'Femoral y glúteo', 'Barra', 'c', z(['Glúteo'], ['Isquiosurales']), { niv: 1, ev: ['espalda', 'cadera'] }),
    E('Hip thrust en máquina', 'gluteo', 'Femoral y glúteo', 'Placas', 'c', z(['Glúteo'], ['Isquiosurales']), { ev: ['cadera'] }),
    E('Puente de glúteo con mancuerna', 'gluteo', 'Femoral y glúteo', 'Mancuerna', 'pm', z(['Glúteo'], ['Isquiosurales'])),
    E('Sentadilla búlgara con mancuernas', 'unilateral', 'Cuádriceps', 'Mancuerna', 'cp', z(['Cuádriceps', 'Glúteo']), { niv: 1, ev: ['rodilla', 'cadera', 'tobillo'] }),
    E('Zancada inversa con mancuernas', 'unilateral', 'Cuádriceps', 'Mancuerna', 'cpm', z(['Cuádriceps', 'Glúteo']), { ev: ['rodilla', 'cadera', 'tobillo'] }),
    E('Extensión de cuádriceps', 'cuadriceps', 'Cuádriceps', 'Placas', 'cp', z(['Cuádriceps']), { ev: ['rodilla'] }),
    E('Curl femoral acostado', 'femoral', 'Femoral y glúteo', 'Placas', 'c', z(['Isquiosurales'])),
    E('Curl femoral sentado', 'femoral', 'Femoral y glúteo', 'Placas', 'cp', z(['Isquiosurales'])),
    E('Elevación de pantorrilla de pie', 'pantorrilla', 'Pantorrilla', 'Placas', 'c', z(['Pantorrilla']), { ev: ['tobillo'] }),
    E('Elevación de pantorrilla con mancuerna', 'pantorrilla', 'Pantorrilla', 'Mancuerna', 'pm', z(['Pantorrilla']), { ev: ['tobillo'] }),
    E('Curl de bíceps con mancuernas', 'biceps', 'Bíceps', 'Mancuerna', 'cpm', z(['Bíceps']), { ev: ['codo', 'muneca'] }),
    E('Curl martillo', 'biceps', 'Bíceps', 'Mancuerna', 'cpm', z(['Bíceps'], ['Antebrazo']), { ev: ['codo'] }),
    E('Extensión de tríceps en polea', 'triceps', 'Tríceps', 'Polea', 'cp', z(['Tríceps'])),
    E('Extensión de tríceps sobre la cabeza con mancuerna', 'triceps', 'Tríceps', 'Mancuerna', 'cpm', z(['Tríceps']), { ev: ['hombro', 'codo', 'cuello'] }),
    E('Plancha', 'core', 'Core', 'Corporal', 'cpm', z(['Abdomen']), { seg: true, ev: ['muneca', 'codo', 'hombro'] }),
    E('Crunch en polea', 'core', 'Core', 'Polea', 'c', z(['Abdomen']), { ev: ['espalda', 'cuello'] }),
    E('Crunch', 'core', 'Core', 'Corporal', 'pm', z(['Abdomen']), { ev: ['espalda', 'cuello'] }),
    // lib: para que tú los elijas; la rutina semanal no los pone sola
    L('Flexiones', 'empuje', 'Pecho', 'Corporal', 'cpm', z(['Pecho medio'], ['Tríceps', 'Deltoide frontal']), { ev: ['hombro', 'muneca'] }),
    L('Press inclinado con barra', 'inclinado', 'Pecho', 'Barra', 'c', z(['Pecho superior'], ['Deltoide frontal', 'Tríceps']), { niv: 1, ev: ['hombro', 'muneca'] }),
    L('Cruce en poleas', 'aperturas', 'Pecho', 'Polea', 'cp', z(['Pecho medio']), { ev: ['hombro'] }),
    L('Press militar con barra', 'hombro', 'Hombro', 'Barra', 'c', z(['Deltoide frontal'], ['Tríceps', 'Deltoide lateral']), { niv: 1, ev: ['hombro', 'cuello', 'espalda'] }),
    L('Fondos en paralelas', 'triceps', 'Tríceps', 'Corporal', 'c', z(['Tríceps'], ['Pecho medio']), { niv: 1, ev: ['hombro', 'codo', 'muneca'] }),
    L('Press francés con barra', 'triceps', 'Tríceps', 'Barra', 'c', z(['Tríceps']), { barra: 22, ev: ['codo', 'muneca'], sinAnim: true }),
    L('Dominadas', 'jalon', 'Espalda', 'Corporal', 'cp', z(['Dorsal'], ['Bíceps']), { niv: 1, ev: ['hombro', 'codo'] }),
    L('Jalón con agarre cerrado', 'jalon', 'Espalda', 'Polea', 'cp', z(['Dorsal'], ['Bíceps'])),
    L('Remo con barra', 'remo', 'Espalda', 'Barra', 'c', z(['Espalda media'], ['Dorsal', 'Bíceps']), { niv: 1, ev: ['espalda'] }),
    L('Remo en máquina', 'remo', 'Espalda', 'Placas', 'c', z(['Espalda media'], ['Dorsal', 'Bíceps'])),
    L('Encogimientos con mancuernas', 'trapecio', 'Espalda', 'Mancuerna', 'cpm', z(['Trapecio']), { ev: ['cuello'], sinAnim: true }),
    L('Curl con barra', 'biceps', 'Bíceps', 'Barra', 'cp', z(['Bíceps']), { barra: 22, ev: ['codo', 'muneca'] }),
    L('Curl en polea', 'biceps', 'Bíceps', 'Polea', 'cp', z(['Bíceps']), { ev: ['codo'] }),
    L('Curl de muñeca con mancuernas', 'antebrazo', 'Bíceps', 'Mancuerna', 'cpm', z(['Antebrazo']), { ev: ['muneca'] }),
    L('Sentadilla hack en máquina', 'sentadilla', 'Cuádriceps', 'Discos', 'c', z(['Cuádriceps'], ['Glúteo']), { ev: ['rodilla', 'cadera'] }),
    L('Peso muerto con barra', 'bisagra', 'Femoral y glúteo', 'Barra', 'c', z(['Isquiosurales', 'Glúteo'], ['Lumbar']), { niv: 1, ev: ['espalda', 'cadera'] }),
    L('Aductores en máquina', 'aductor', 'Aductores', 'Placas', 'c', z(['Aductores']), { ev: ['cadera'] }),
    L('Abductores en máquina', 'abductor', 'Femoral y glúteo', 'Placas', 'c', z(['Glúteo medio']), { ev: ['cadera'] }),
    L('Elevación de pantorrilla sentado', 'pantorrilla', 'Pantorrilla', 'Placas', 'c', z(['Pantorrilla']), { ev: ['tobillo'] }),
    L('Elevación de piernas acostado', 'core', 'Core', 'Corporal', 'cpm', z(['Abdomen']), { ev: ['espalda', 'cadera'] }),
    L('Plancha lateral', 'oblicuo', 'Core', 'Corporal', 'cpm', z(['Oblicuos']), { seg: true, ev: ['hombro', 'codo'], sinAnim: true }),
    L('Giro ruso con mancuerna', 'oblicuo', 'Core', 'Mancuerna', 'cpm', z(['Oblicuos']), { ev: ['espalda'] }),
    L('Leñador en polea', 'oblicuo', 'Core', 'Polea', 'cp', z(['Oblicuos']), { ev: ['espalda', 'hombro'] }),
    L('Extensión de espalda en banco', 'lumbar', 'Core', 'Corporal', 'cp', z(['Lumbar'], ['Glúteo']), { sinAnim: true }),
    L('Superman', 'lumbar', 'Core', 'Corporal', 'cpm', z(['Lumbar']), { sinAnim: true })
  ];
  const ASISTIDA = { asistida: true, howTo: 'Asistencia de la máquina' };   // el peso te ayuda: menos es más difícil
  // v13.1: 250 más para buscarlos y elegirlos (mas: ni la rutina semanal ni la sugerida los ponen solas)
  const MAS = typeof module !== 'undefined' && module.exports ? require('./ejercicios.js') : raiz.EJERCICIOS;
  MAS.forEach(g => g[7].split('|').forEach(x => {
    const m = /^(.*?)([!+"^]*)$/.exec(x), si = c => m[2].includes(c);
    CATALOGO.push(L(m[1], g[0], g[1], g[2], g[3], z(g[4], g[5]), Object.assign({ mas: true, niv: si('!') ? 1 : 0, ev: g[6], sinAnim: !si('^') }, si('"') ? { seg: true } : {}, si('+') ? ASISTIDA : {},
      g[0] === 'biceps' && g[2] === 'Barra' ? { barra: 22 } : {})));
  }));
  /* ----- Ejercicios que agregas tú (a mano o con la foto de la máquina) ----- */
  // Como se dice en el gym → [zona del cuerpo, tipo, músculo]
  const MUSCULOS = { 'Pecho': ['Pecho medio', 'empuje', 'Pecho'], 'Pecho superior': ['Pecho superior', 'inclinado', 'Pecho'], 'Hombros': ['Deltoide frontal', 'hombro', 'Hombro'], 'Hombro de lado': ['Deltoide lateral', 'lateral', 'Hombro'],
    'Hombro de atrás': ['Deltoide posterior', 'posterior', 'Hombro'], 'Tríceps': ['Tríceps', 'triceps', 'Tríceps'], 'Espalda ancha': ['Dorsal', 'jalon', 'Espalda'], 'Espalda media': ['Espalda media', 'remo', 'Espalda'],
    'Trapecio': ['Trapecio', 'trapecio', 'Espalda'], 'Bíceps': ['Bíceps', 'biceps', 'Bíceps'], 'Antebrazo': ['Antebrazo', 'antebrazo', 'Bíceps'], 'Cuádriceps': ['Cuádriceps', 'cuadriceps', 'Cuádriceps'],
    'Femoral': ['Isquiosurales', 'femoral', 'Femoral y glúteo'], 'Glúteos': ['Glúteo', 'gluteo', 'Femoral y glúteo'], 'Pantorrilla': ['Pantorrilla', 'pantorrilla', 'Pantorrilla'], 'Aductores': ['Aductores', 'aductor', 'Aductores'],
    'Abductores': ['Glúteo medio', 'abductor', 'Femoral y glúteo'], 'Abdomen': ['Abdomen', 'core', 'Core'], 'Oblicuos': ['Oblicuos', 'oblicuo', 'Core'], 'Espalda baja': ['Lumbar', 'lumbar', 'Core'],
    // v13.1: más opciones. Cada una cae en la zona del cuerpo más cercana de las que la app sí mide; el cuarto dato son las que también trabaja
    'Pecho inferior': ['Pecho medio', 'empuje', 'Pecho'], 'Serrato': ['Oblicuos', 'oblicuo', 'Core'], 'Hombro completo': ['Deltoide frontal', 'hombro', 'Hombro', ['Deltoide lateral', 'Deltoide posterior']],
    'Manguito rotador': ['Deltoide posterior', 'posterior', 'Hombro'], 'Cuello': ['Trapecio', 'trapecio', 'Espalda'], 'Romboides': ['Espalda media', 'remo', 'Espalda'], 'Redondo mayor': ['Dorsal', 'jalon', 'Espalda'],
    'Espalda completa': ['Dorsal', 'jalon', 'Espalda', ['Espalda media', 'Lumbar']], 'Braquial': ['Bíceps', 'biceps', 'Bíceps', ['Antebrazo']], 'Tríceps, cabeza larga': ['Tríceps', 'triceps', 'Tríceps'],
    'Brazo completo': ['Bíceps', 'biceps', 'Bíceps', ['Tríceps', 'Antebrazo']], 'Glúteo medio': ['Glúteo medio', 'abductor', 'Femoral y glúteo'], 'Flexores de cadera': ['Cuádriceps', 'cuadriceps', 'Cuádriceps', ['Abdomen']],
    'Sóleo': ['Pantorrilla', 'pantorrilla', 'Pantorrilla'], 'Tibial': ['Pantorrilla', 'pantorrilla', 'Pantorrilla'], 'Pierna completa': ['Cuádriceps', 'sentadilla', 'Cuádriceps', ['Glúteo', 'Isquiosurales']],
    'Abdomen bajo': ['Abdomen', 'core', 'Core'], 'Abdomen profundo': ['Abdomen', 'core', 'Core', ['Lumbar']], 'Core completo': ['Abdomen', 'core', 'Core', ['Oblicuos', 'Lumbar']],
    'Cuerpo completo': ['Cuádriceps', 'sentadilla', 'Cuádriceps', ['Glúteo', 'Espalda media', 'Deltoide frontal', 'Abdomen']] };
  // o = { nombre, musculo: clave de MUSCULOS, modalidad, seg: se mide en segundos, ayuda: el peso te ayuda (asistido), apoyo: [zonas que ayudan], como: técnica }
  const propio = o => { const m = MUSCULOS[o.musculo] || MUSCULOS.Pecho, junto = (o.apoyo || []).concat(m[3] || []);
    return E(o.nombre, m[1], m[2], o.modalidad, 'cpm', z([m[0]], junto.filter((x, i) => x !== m[0] && junto.indexOf(x) === i).slice(0, 5)),
      Object.assign({ lib: true, propio: true, sinAnim: true, seg: !!o.seg, tecnica: o.como || '' }, o.ayuda && o.modalidad !== 'Corporal' ? ASISTIDA : {})); };
  // Un ejercicio del catálogo con lo que tú le corregiste. Lo que no cambiaste (nombre, dónde se hace, molestias) sigue igual;
  // si cambias el equipo o el músculo, el dibujo animado ya no aplica
  const editado = (e, o) => {
    const n = propio(Object.assign({}, o, { nombre: e.ejercicio })), mismo = n.zonas[0].z === e.zonas[0].z, igual = mismo && n.modalidad === e.modalidad;
    return Object.assign(n, { eq: e.eq, ev: e.ev, niv: e.niv, lib: e.lib, mas: e.mas, propio: false, editado: true, sinAnim: igual ? e.sinAnim : true, barra: igual ? e.barra : n.barra }, mismo ? { tipo: e.tipo, musculo: e.musculo } : {});
  };

  // De qué día es cada ejercicio (los mismos grupos que usa la hoja)
  const DIA = { empuje: 'Push', inclinado: 'Push', aperturas: 'Push', hombro: 'Push', lateral: 'Push', triceps: 'Push', jalon: 'Pull', remo: 'Pull', posterior: 'Pull', biceps: 'Pull', trapecio: 'Pull', antebrazo: 'Pull',
    core: 'Core', oblicuo: 'Core', lumbar: 'Core' };
  const diaDe = e => DIA[e.tipo] || 'Legs';
  const GRANDES = ['empuje', 'inclinado', 'hombro', 'jalon', 'remo', 'sentadilla', 'bisagra', 'gluteo', 'unilateral'];
  // Qué lleva cada sesión, de lo más a lo menos importante: si tienes poco tiempo, se recorta por abajo
  const S = {
    'Completo A': ['sentadilla', 'empuje', 'remo', 'femoral', 'lateral', 'core', 'biceps', 'triceps', 'pantorrilla'],
    'Completo B': ['bisagra', 'jalon', 'inclinado', 'unilateral', 'posterior', 'triceps', 'biceps', 'core', 'pantorrilla'],
    'Completo C': ['gluteo', 'hombro', 'jalon', 'cuadriceps', 'empuje', 'remo', 'core', 'pantorrilla', 'biceps'],
    'Torso A': ['empuje', 'remo', 'hombro', 'jalon', 'lateral', 'biceps', 'triceps', 'posterior', 'core'],
    'Torso B': ['jalon', 'inclinado', 'remo', 'aperturas', 'posterior', 'lateral', 'triceps', 'biceps', 'core'],
    'Pierna A': ['sentadilla', 'bisagra', 'cuadriceps', 'femoral', 'pantorrilla', 'core', 'gluteo'],
    'Pierna B': ['gluteo', 'sentadilla', 'femoral', 'unilateral', 'pantorrilla', 'core', 'cuadriceps'],
    'Empuje A': ['empuje', 'hombro', 'inclinado', 'lateral', 'triceps', 'aperturas', 'core'],
    'Empuje B': ['inclinado', 'empuje', 'lateral', 'aperturas', 'triceps', 'hombro', 'core'],
    'Jalón A': ['jalon', 'remo', 'posterior', 'biceps', 'core', 'remo', 'biceps'],
    'Jalón B': ['remo', 'jalon', 'posterior', 'biceps', 'core', 'jalon', 'biceps']
  };
  const REPARTO = { 1: ['Completo A', 'Completo B'], 2: ['Completo A', 'Completo B'], 3: ['Completo A', 'Completo B', 'Completo C'], 4: ['Torso A', 'Pierna A', 'Torso B', 'Pierna B'],
    5: ['Torso A', 'Pierna A', 'Empuje B', 'Jalón B', 'Pierna B'], 6: ['Empuje A', 'Jalón A', 'Pierna A', 'Empuje B', 'Jalón B', 'Pierna B'] };
  const GRUPOS = { pecho: ['empuje', 'inclinado', 'aperturas'], espalda: ['jalon', 'remo'], hombros: ['lateral', 'hombro', 'posterior'], brazos: ['biceps', 'triceps'],
    abdomen: ['core'], gluteos: ['gluteo', 'bisagra'], piernas: ['sentadilla', 'cuadriceps', 'unilateral', 'femoral', 'pantorrilla'] };

  // Series, repeticiones y descanso según tu objetivo y experiencia
  function dosis(p, e, i, extra) {
    const grande = GRANDES.includes(e.tipo), suave = !!p.medico || Number(p.edad) >= 65;
    let s = grande ? (p.exp === 2 ? 4 : 3) : (p.exp ? 3 : 2), r, d;
    if (p.objetivo === 'fuerza') { r = !grande ? [8, 12] : i < 2 && p.exp ? [4, 6] : [6, 8]; d = !grande ? 90 : i < 2 ? 180 : 120; if (grande && i < 2 && p.exp) s = 4; }
    else if (p.objetivo === 'condicion') { r = [12, 15]; d = 60; }
    else if (p.objetivo === 'grasa') { r = grande ? [8, 12] : [12, 15]; d = grande ? 90 : 60; }
    else { r = !grande ? [10, 15] : i === 0 && p.exp ? [6, 10] : [8, 12]; d = grande ? 120 : 75; }
    if (e.tipo === 'lateral' || e.tipo === 'posterior') r = [12, 20];
    if (suave) { s = Math.max(2, s - 1); r = [Math.max(10, r[0]), Math.max(15, r[1])]; }
    if (extra && !suave) s++;
    if (e.seg) { r = [20, 45]; d = 60; }
    return { series: s, min: r[0], max: r[1], descanso: d };
  }
  const CALENTAR = 8;   // minutos de calentamiento que se apartan al armar una rutina
  const minutos = l => Math.round(CALENTAR + l.reduce((a, x) => a + (x.series * (40 + x.descanso) + 45) / 60, 0));

  function rutina(p) {
    const molestias = p.molestias || [], prio = [].concat.apply([], (p.zonas || []).map(g => GRUPOS[g] || []));
    const sirve = e => e.eq.includes(p.equipo || 'c') && !e.ev.some(x => molestias.includes(x));
    const usados = {}, evitados = {};
    const sesiones = REPARTO[Math.min(6, Math.max(1, p.dias.length))].map(nombre => {
      // Lo que quieres mejorar se adelanta en la sesión (más fresco y menos riesgo de que se recorte)
      const orden = S[nombre].map((t, i) => ({ t: t, n: i - (prio.includes(t) ? 2.5 : 0) })).sort((a, b) => a.n - b.n).map(x => x.t);
      const lista = [];
      orden.forEach(t => {
        const todos = CATALOGO.filter(e => !e.lib && e.tipo === t && e.eq.includes(p.equipo || 'c'));
        let ops = todos.filter(e => sirve(e) && !lista.some(x => x.ejercicio === e.ejercicio));
        if (!p.exp && ops.some(e => !e.niv)) ops = ops.filter(e => !e.niv);   // quien empieza, primero lo que pide menos técnica
        if (!ops.length) { if (todos.length && !todos.some(sirve)) evitados[t] = true; return; }
        // El que menos has usado en la semana; si empatan, el que va con tu nivel (con experiencia, barra; si empiezas, máquina o mancuerna)
        const e = ops.slice().sort((a, b) => (usados[a.ejercicio] || 0) - (usados[b.ejercicio] || 0) || (p.exp ? b.niv - a.niv : a.niv - b.niv))[0];
        const x = Object.assign({ tipo: t, ejercicio: e.ejercicio }, dosis(p, e, lista.length, prio.includes(t)));
        if (lista.length >= 3 && minutos(lista.concat([x])) > p.min) return;
        lista.push(x); usados[e.ejercicio] = (usados[e.ejercicio] || 0) + 1;
      });
      // Con poco tiempo, tres ejercicios a los que sí les alcance
      while (minutos(lista) > p.min && lista.some(x => x.series > 2)) lista.slice().sort((a, b) => b.series - a.series)[0].series--;
      return { nombre: nombre, ejercicios: lista, min: minutos(lista) };
    });
    const dias = p.dias.slice().sort((a, b) => (a + 6) % 7 - (b + 6) % 7);
    return { sesiones: sesiones, semana: dias.map((d, i) => ({ dia: d, sesion: sesiones[i % sesiones.length].nombre })), sin: Object.keys(evitados) };
  }
  // Para cambiar un ejercicio ocupado: otros del mismo tipo que sí puedes hacer
  const alternativas = (p, tipo, menos) => CATALOGO.filter(e => e.tipo === tipo && e.eq.includes(p.equipo || 'c') && !e.ev.some(x => (p.molestias || []).includes(x)) && !menos.includes(e.ejercicio));

  /* ----- Para hoy: la rutina que te conviene según tu objetivo ----- */
  const ORDEN_DIA = { Push: ['empuje', 'hombro', 'inclinado', 'lateral', 'triceps', 'aperturas', 'triceps'], Pull: ['jalon', 'remo', 'posterior', 'biceps', 'remo', 'jalon', 'biceps'],
    Legs: ['sentadilla', 'bisagra', 'cuadriceps', 'femoral', 'gluteo', 'pantorrilla', 'unilateral'], Core: ['core', 'oblicuo', 'lumbar', 'core'], Full: S['Completo A'] };
  // dia: Push | Pull | Legs | Core | Full; zonas: músculos elegidos (vacío = todo el día completo)
  function sugerida(p, dia, zonas) {
    const puede = CATALOGO.filter(e => !e.mas && e.eq.includes(p.equipo || 'c') && !e.ev.some(x => (p.molestias || []).includes(x)) && (p.exp || !e.niv));
    const prio = [].concat.apply([], (p.zonas || []).map(g => GRUPOS[g] || [])), lista = [], libre = e => !lista.some(x => x.ejercicio === e.ejercicio);
    const orden = (a, b) => (a.lib ? 1 : 0) - (b.lib ? 1 : 0) || (p.exp ? b.niv - a.niv : 0);
    const tope = dia === 'Core' ? 4 : zonas && zonas.length ? Math.min(7, zonas.length * 3) : 7;
    const poner = e => {
      if (!e || lista.length >= tope) return;
      const x = Object.assign({ tipo: e.tipo, ejercicio: e.ejercicio }, dosis(p, e, lista.length, prio.includes(e.tipo)));
      if (lista.length < 2 || minutos(lista.concat([x])) <= p.min) lista.push(x);
    };
    if (zonas && zonas.length) {
      // Una vuelta por cada músculo que elegiste, empezando por los ejercicios grandes; hasta tres por músculo
      for (let v = 0; v < 3; v++) zonas.forEach(q => poner(puede.filter(e => libre(e) && (dia === 'Full' || diaDe(e) === dia) && e.zonas.some(x => x.w === 1 && [].concat(q).includes(x.z)))
        .sort((a, b) => (lista.some(x => x.tipo === a.tipo) ? 1 : 0) - (lista.some(x => x.tipo === b.tipo) ? 1 : 0) || orden(a, b) || (GRANDES.includes(b.tipo) ? 1 : 0) - (GRANDES.includes(a.tipo) ? 1 : 0))[0]));
      lista.sort((a, b) => (GRANDES.includes(b.tipo) ? 1 : 0) - (GRANDES.includes(a.tipo) ? 1 : 0));
    } else (ORDEN_DIA[dia] || ORDEN_DIA.Full).forEach(t => poner(puede.filter(e => e.tipo === t && libre(e)).sort(orden)[0]));
    return { ejercicios: lista, min: minutos(lista) };
  }
  // Calentamiento del día: subir el pulso y mover lo que vas a usar. Con meta de bajar grasa o condición, más rato de cardio
  function calentamiento(p, dia) {
    const C = (id, t, d, min, ev) => ({ id: id, t: t, d: d, min: min, ev: ev || [] }), largo = p.objetivo === 'grasa' || p.objetivo === 'condicion';
    const cardio = p.equipo === 'm' ? C('marcha', 'Marcha en tu lugar', 'Sube las rodillas, a paso que te deje platicar', largo ? 6 : 4) : C('cardio', 'Bici o caminadora suave', 'A paso que te deje platicar', largo ? 8 : 5);
    const M = { brazos: C('brazos', 'Círculos de brazos', '15 hacia adelante y 15 hacia atrás', 1), pared: C('pared', 'Flexiones en la pared', '2 series de 10', 2, ['muneca', 'hombro']), escapula: C('escapula', 'Juntar las escápulas', '2 series de 12, sin encoger los hombros', 1),
      gato: C('gato', 'Gato y camello', '10 veces, despacio', 1, ['muneca']), sentadilla: C('sentadilla', 'Sentadillas sin peso', '2 series de 12', 2, ['rodilla']), pierna: C('pierna', 'Balanceo de piernas', '12 con cada pierna', 1),
      cadera: C('cadera', 'Círculos de cadera y tobillo', '10 por lado', 1), bicho: C('bicho', 'Bicho muerto', '2 series de 8 por lado', 2) };
    const van = { Push: ['brazos', 'pared', 'escapula'], Pull: ['brazos', 'gato', 'escapula'], Legs: ['sentadilla', 'pierna', 'cadera'], Core: ['gato', 'bicho'], Full: ['brazos', 'sentadilla', 'gato'] }[dia] || ['brazos', 'sentadilla'];
    return [cardio].concat(van.map(k => M[k])).filter(c => !c.ev.some(x => (p.molestias || []).includes(x))).map(c => ({ id: c.id, t: c.t, d: c.d, min: c.min }));
  }

  const PLAN = { MUSCULOS: MUSCULOS, propio: propio, editado: editado, sugerida: sugerida, calentamiento: calentamiento, diaDe: diaDe, GRASA: GRASA, CATALOGO: CATALOGO, GRUPOS: GRUPOS, imc: imc, pesoMinimo: pesoMinimo, pesoSugerido: pesoSugerido, metas: metas, rumbo: rumbo, tendencia: tendencia, ajusteKcal: ajusteKcal, estancados: estancados, dosis: dosis, rutina: rutina, alternativas: alternativas };
  if (typeof module !== 'undefined' && module.exports) module.exports = PLAN;
  else raiz.PLAN = PLAN;
})(this);
