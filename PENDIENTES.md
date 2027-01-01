# Pendientes y contexto (para seguir en un chat nuevo)

Actualizado: 03/12/2026. Pega este archivo (o su link) al empezar un chat nuevo.

## Dónde está todo

| Pieza | Dónde | Estado |
|---|---|---|
| App Gym (PWA) | repo público `MartinRTX/Gym`, Pages en https://martinrtx.github.io/Gym/ | **v11.0 publicada** (02/12): Reloj en vez del chat, sin brincos, traspaso en pareja; **v11.1**: agente del reloj y fuerza con el reloj; **v11.2** (03/12): fuentes de datos (ver abajo) |
| Rama de trabajo | `claude/fitness-app-visual-design-x9iz7n` | Publicar = adelantar `main` a esta rama, **solo cuando Martin diga "publica"** |
| APK Gym | carpeta `apk/` (Capacitor, carga la URL de Pages) | Compilación nueva (03/12) con Health Connect **solo peso** (`READ_WEIGHT`); firma verificada por el workflow |
| Apps Script de Gym | repo **privado** `MartinRTX/Gym-script` (`src/AppGym.js`, `src/Maquina.js`, `src/Código.js`) | **9.2** (03/12): `saveSalud` solo acepta pasos/sueño del reloj (desde 26/11) y el peso de la báscula (solo en días sin peso); ya no importa trotes de Health Connect. **9.1** (02/12): acción `relojIA` (la IA lee el día del reloj, 12 al día) y `resumen.fuerzaDias` (cada sesión de fuerza de 35 días: grupo, series, hora y zonas); 9.0: pruebas del servidor, `panel`, límite de intentos |
| Reloj Garmin | hoja **"Garmin 2026"** con `script/Garmin.gs` pegado a mano (Personal API oficial; key y clave en propiedades del script, nunca en el código) | v11.0 publicada (pestaña Reloj y carreras a Trote); **v11.1**: agente «Cómo vas», qué es cada dato, IA del día y sesión de fuerza empatada con el reloj; **v11.5**: complemento no oficial (repo **privado** `MartinRTX/garmin-complemento`, GitHub Actions 2 veces al día → acción `complemento` de **Garmin.gs 1.3**: pestañas "Complemento", "Métricas" y "Detalle actividades") en Reloj: «Readiness y carga», «Tu forma» y clima/zonas/splits de cada actividad |
| Panel | repo público `MartinRTX/Panel` (Pages /Panel/, APK propia) | **1.8 publicada** (11/11): Gym en una llamada (`panel`) e identificador del celular |

Versiones que deben ir juntas: `VERSION_APP` en `app.js` = `VERSION` en `sw.js` (`herramientas/revisar.js` falla si no).
`SCRIPT_ESPERADO` (en `app.js`, junto a `VERSION_APP`) ≤ `SCRIPT_VERSION` en `AppGym.js`. El `versionName` del APK sale de `VERSION_APP`.

## v13.9 (30/12): compartir rutinas, animaciones con IA y el descanso en la barra

- `compartir.js`: «Compartir» en la rutina (por empezar o empezada). La rutina va completa dentro del link, después de `#rutina=` (JSON comprimido en base64url): no se guarda en ningún servidor. Van ejercicios y sus animaciones, nunca pesos ni registros. `leerRutina`/`revisarRutina` limpian lo que llega; los ejercicios que faltan se crean al tocar «Usarla hoy» (`crearEjercicio`, en `nuevo.js`, celular u hoja).
- Se manda con el menú de Android (plugin `compartir`, porque el WebView no trae `navigator.share`). Entre Pixel 6 o más nuevos se comparte juntando los teléfonos: eso lo hace Android, no la app. En el navegador, «Abrir en mi app Gym» usa `gymmb://rutina/…` (`preparar-android.js` lo registra).
- `anim-ia.js`: la IA contesta posiciones del cuerpo (grados) al empezar y al terminar, y `animaciones.js` (`limpiarMovimiento`, `deMovimiento`) las revisa y las dibuja. Si le falta información, pregunta. Con clave propia acepta fotos; con hoja y sin clave usa la acción `chat` del script, solo texto. Se guardan en `gym_anim_ej`. 24 ya vienen listas (`MOV_LISTOS`).
- `Descanso.java`: el descanso en la barra de notificaciones con cuenta regresiva, +30 s y Omitir; en Android 16 pide salir junto a la hora. También da el aviso del final. Permiso nuevo `USE_EXACT_ALARM` para que llegue a tiempo.
- «Cuántos ejercicios» en la rutina: de 1 a 12, agrega el que mejor completa lo que falta.
- **Hay que reinstalar el APK** para el descanso en la barra, el menú de compartir y abrir links en la app. Con el anterior todo lo demás funciona y «Compartir» copia el link.
- Falta probar en teléfonos de verdad: juntar dos Pixel, la notificación en Android 16 y la IA real con ejercicios raros.

## v13.8 (29/12): respaldo que sí se puede restaurar

- `respaldo.js`, Ajustes › Respaldo: guardar una copia, restaurarla (dice antes qué trae y qué se perdería), deshacer, y recordatorio sin hoja (nunca, semana o mes, y la hora). En un celular nuevo: «Tengo una copia de mis datos» en la primera pregunta.
- Sin hoja la copia trae todo; con hoja, solo lo que vive en el celular. Nunca claves (`SIN_COPIA`). Solo entran claves anotadas en ALMACEN.
- En el APK la descarga no hacía nada: `prepararArchivo` y `guardarArchivo` (GymNativoPlugin) usan la ventana de Android. **Hay que reinstalar el APK**; con el anterior la app lo dice y da el link.
- Script 9.5: la copia semanal de cada hoja en Drive se hace sola en `recordatorioDiario` (el activador de antes nunca se instaló: solo había una copia, del 21/10). `DATA.respaldo` = día de la última.
- Aaron tiene hoja, con series hasta el 18/12.

## v13.7 (29/12): regresarse de una rutina que no era

- «Quitar esta rutina» en la rutina, entrenando y en «¿Qué vamos a entrenar hoy?», siempre con Deshacer. Lo registrado no se toca; si no habías hecho nada, también para el reloj de la sesión.
- Tocar otra ya no pierde la que tenías: queda en `r.previa` (solo una) y sale «Volver a la que tenías».

## v13.6 (29/12): peso para empezar en ejercicios nuevos

- Un ejercicio con peso y sin historial muestra «Para empezar: 40 a 50 lb», de cuál sale y «Usar». Nunca se llena solo. Se apaga en Ajustes › Entrenamiento (`pesoInicio`). «De dónde sale» deja elegir otro de referencia (`gym_teorico`).
- La cuenta está en `peso-teorico.js` (pura, con pruebas): tu fuerza estimada en uno que ya haces ÷ lo típico de ese × lo típico del nuevo. Lo típico sale de los estándares de strengthlevel.com (hombres, intermedio); los marcados con ~ no los publica y van a la baja.
- Lo que no tiene con qué compararse (asistidos, sin peso, aductores, abdomen, encogimientos…) sigue con el consejo de siempre: mejor nada que un número inventado.
- «Press militar (máquina o mancuernas)»: decide cuál es por cuánto cargas frente a tus demás ejercicios. Máquina nueva en «Varias máquinas»: orienta lo que haces en la otra, con margen amplio.

## v13.5 / script 9.4 (29/12): varias máquinas para el mismo ejercicio

- Menú ⋮ del ejercicio › «Varias máquinas» (`varias-maquinas.js`): la persona decide en qué ejercicios, les pone nombre y foto. Con dos o más sale el selector arriba de la tarjeta. Nada fijo en el código.
- Cada máquina lleva su historial, sugerencia, récords, paso y ajuste. La misma puede servir para varios ejercicios (aductores y abductores): el peso se sigue aparte en cada uno. En Progreso, la gráfica se puede ver por máquina.
- Datos: `DATA.maquinas` y, solo en esos ejercicios, `ex.sesiones`. `conMaquinas(d)` pone el ejercicio como se ve desde la máquina elegida (lo general queda en `ex.gral`) y usa el mismo motor (`progresar`).
- Hoja: Series M «Máquina» y N «ID máquina»; la lista, en la Propiedad `MAQ_<clave>`. Con un script anterior al 9.4 la app no lo ofrece. Las fotos se quedan en el celular, como las de siempre.
- El 9.3 estaba apartado para guardar `perfilPlan` en la hoja y no se ha hecho; por eso este es el 9.4. En pareja, el selector es solo para lo tuyo.

## Fuentes de datos (v11.2 / script 9.2, 03/12)

- **Ya no se usa Samsung Health.** La actividad sale solo del reloj Garmin (hoja "Garmin 2026", pestaña Diario).
- **Health Connect: solo el peso** de la báscula Femmto (`com.femmto.app`, en `bascula.js`; en Ajustes › Diagnóstico se puede elegir otra app si el paquete fuera distinto).
  Por día (Hermosillo): el primer pesaje antes de las 10 am, o el primero del día. Va a "Peso diario" C con 2 decimales, **solo si la fila no tiene peso**.
  Si no hay ningún peso de Femmto, la app lo avisa (una vez al día) con las apps de donde sí llegó.
- **Salud (pasos y sueño):** la app manda lo del reloj (`fuente: 'garmin'`) y el script escribe del 26/11/2026 en adelante. Lo anterior y los check-in (E–G) no se tocan.
  El 03/12 se corrigieron a mano (con los de Garmin) los pasos del 26/11 al 03/12, que aún venían de Health Connect.
- **Trotes:** solo del reloj (`ga-…`). El script no repite un ID ni una carrera del mismo día y km que ya esté anotada.
- **Aviso de pasos de las 5 pm:** sale en la app con los pasos del reloj; el aviso nativo (con la app cerrada) se apagó porque leía Health Connect.
- Las notas viejas de Trotes que dicen "Samsung Health" son datos de Martin: se quedan.

## Reglas que no cambian

- La API key de Gemini solo en Script Properties. `AppGym.gs` nunca al repo público.
- Nunca imprimir ni subir la clave de la app, el id de la hoja, ni `.clasprc.json` (la credencial de clasp).
- Datos personales reales nunca al repo: las pruebas usan `tests/e2e/datos-prueba.json` (ficticio).
- Pedir confirmación antes de borrar datos y antes de hacer un cambio grande.
- Antes de compilar el APK: confirmar que se firma con la MISMA keystore (el workflow verifica el SHA-256). La keystore nunca va al repo.
- Decisiones de Martin: la licencia de los datos INCMNSZ y la credencial de clasp se quedan como están.

## Cómo probar

```bash
node herramientas/revisar.js            # versiones, sin onclick en texto, todo el HTML con la plantilla, claves en ALMACEN, etc.
npx -y -p typescript@6.0.2 tsc -p tsconfig.json   # revisión de tipos de toda la app (0 avisos)
node --test tests/*.test.js              # 102 pruebas de lógica
NODE_PATH=/opt/node-tools/node_modules node tests/e2e/correr.js [filtro]   # 347 pruebas de pantalla (Playwright)
NODE_PATH=/opt/node-tools/node_modules node herramientas/mapa.js   # quién usa a quién (y "cortes" para partir un archivo)
NODE_PATH=/opt/node-tools/node_modules node herramientas/comparar-pantallas.js [ref] [filtro]   # antes y después: ¿se pinta igual?
NODE_PATH=/opt/node-tools/node_modules node herramientas/galeria-animaciones.js [salida.png] [filtro]   # cada animación en 4 momentos
```

En GitHub corren solas: "Pruebas" (revisar + unidad + pantalla), "APK Android" (desde `main`) y Pages.
En Gym-script: "Publicar script" (revisa en todas las ramas; en `main` hace `clasp push`, versión nueva,
actualiza la MISMA implementación y prueba que conteste "Clave incorrecta").

## v13.4 (29/12)

- **Comida › Tu día:** cada comida va en su recuadro; en la que se está anotando, borde del color de énfasis y la etiqueta «Se anota aquí» rellena.

## v13.3 (28/12)

- **Hora de cada aviso** en Ajustes › Avisos (`horaAviso` en `comida-dia.js`, guardada en `gym_cfg_hora_<aviso>`): peso, cintura, proteína, calorías, pasos, dormir y semana del reloj. De fábrica, peso y cintura salen a las 5 am (antes 7 y 8).
  El correo de «lo que toca» (5 am) lo manda el script: esa hora no se cambia desde la app.
- **Color de énfasis** en Ajustes › General (`color.js`; se guarda en `gym_color`). `tema.js` saca de ese color los tonos de cada tema y los ajusta para que siempre se lean; `index.html` conserva el azul de siempre. Los colores de los macros en Comida no cambian.

## v13.2 (27/12)

- **Receta a medias:** cada cambio se guarda en `gym_rec_borrador` (uno para la nueva y uno por receta editada); se borra al guardarla o con «Empezar de cero» (con Deshacer). Atrás desde el buscador o la cantidad regresa un paso.
- **Buscador de la receta con IA:** calcula lo que escribiste y lo agrega como producto tuyo, uno o todos.
- **Lo que más comes** en el desayuno, la comida o la cena (`sugerenciasHora`, 60 días, 3 botones) en lugar de Licuado, Tupper y Cena; también en el + de cada comida. Las recetas de fábrica siguen en «Con un toque» › Editar.

- **Tu objetivo manda** (`objetivo.js`, cuentas en `plan.js`; solo con «Mi configuración inicial»): el ritmo de peso se juzga según bajes, subas o te mantengas; las calorías del plan se revisan cada 2 semanas con la tendencia de 21 días (±100–150 kcal, con «Dejar las de antes»); aviso de ejercicios estancados y descarga también sin hoja.

## v13.1 (27/12)

- **Ejercicios:** `ejercicios.js` trae 250 más (con `mas: true`: salen al buscar y elegir, no se meten solos en la rutina sugerida). Con hoja, la lista sigue saliendo del Catálogo de la hoja.
- **Ejercicio nuevo:** además de fotos, una descripción (`deDescripcion` la entiende sin IA). «El peso que pones»: es la carga o me ayuda (asistido: progresar es quitarle). Más músculos en `PLAN.MUSCULOS`.
- **Editar ejercicio** (en la rutina y en el menú del ejercicio): sin hoja se guarda en `editados`/`propios`; con hoja, en `gym_ej_edit` de ese celular (el script no edita ejercicios). Los del catálogo no cambian de nombre.
- **Comida** (`comida-mia.js`): estrella amarilla (el color lo pidió Martin), «Con un toque» con Editar, comidas compuestas (recetas `r-…`), agregarle más o cambiar lo ya anotado (`COMIDA_IA.para`) y pista para la foto (`nota`).

## v13.0 (22/12)

- **Comida rediseñada** (`comida.css` nuevo, `comida-dia.js`): semana arriba, anillo con los tres macros a un lado, «¿Qué comiste?» como lo principal, «Tu día» con un + por comida (foto, escribir, buscar, código) y resultados de la IA en dos renglones.
- **Foto de comida** (`comida-foto.js`, `ia.js`): por qué fallaba: sin hoja no existía la acción `fotoIA` (no pasaba nada); cada modelo de Gemini se probaba una vez y salía «ocupada»; si había versión nueva, la app se recargaba con la cámara abierta y se perdía la foto. Ahora `insistirIA` reintenta con pausas y dice en qué va, la foto se guarda en IndexedDB (`@foto-comida`) hasta tener resultado, y no se recarga mientras lee.
- **Buscador y escribir**: 221 platillos en `PLATILLOS` (`nutricion.js`; valores aproximados por 100 g), corrector por cómo suena, `COMUN` (qué es «taco» o «agua» a secas). Lo que se entiende con seguridad se calcula sin IA (`comidaAlInstante`); lo demás va a la IA, que ahora devuelve `duda` y se le puede corregir. Si un modelo de Gemini no contesta pronto, se le pregunta también al siguiente.
- **Chat** (`charla.js`): globo flotante en todas las pestañas (se arrastra). En cada pregunta manda el texto de la pantalla abierta y los datos del día. Solo contesta, no cambia nada. Con hoja usa la acción `chat` del script; sin hoja, la clave del celular.
- `apk.yml` (rama `para-martin`) ya declara la cámara: hay que compilar e instalar ese APK una vez.

## v12.11 (20/12)

- «Tomar con la cámara» / «Elegir de la galería» ya no solo eligen el modo: abren de una vez la cámara o la galería para la siguiente foto que falta (antes, tocar la cámara, que ya estaba elegida, no hacía nada).
- Recordatorio: la cámara en el APK necesita el APK con `<queries>` IMAGE_CAPTURE (compilación del 20/12 en adelante); con el APK viejo siempre sale la galería.

- APK de prueba: el link daba 404 a veces. El workflow borraba el release y la etiqueta y los creaba otra vez enseguida; GitHub a veces dejaba el nuevo como borrador escondido. Ahora mueve la etiqueta y reemplaza el APK en el mismo release (`upload --clobber`), borra borradores viejos y al final revisa que el link público descargue (si no, la compilación falla).

## v12.10 (20/12)

- Quitar un ejercicio con la rutina empezada: «Quitar … de la rutina» en el ejercicio abierto (si no lleva series), «Quitar» con texto en Editar, y en su menú. Con «Deshacer».
- Ejercicio nuevo con hoja: espera hasta 90 s; si se acaba el tiempo, vuelve a leer la hoja y si ya está cuenta como guardado. El error viejo se borra al reintentar (antes salía «tu hoja tardó demasiado» con el botón en «Guardando…»). Reintentar no duplica (el script contesta «ya»).
- Foto de máquina nueva: botones «Tomar con la cámara» / «Elegir de la galería». En el APK de prueba se declara la app de cámara (`<queries>` con IMAGE_CAPTURE): sin eso, Android 11+ la esconde y Capacitor abre la galería. **El apk.yml de Martin (main/para-martin) no lo tiene**: si él quiere la cámara, hay que agregarlo igual.
- Reloj con colores (solo esa pantalla): verde/ámbar en «Cómo vas» y en la tabla de la semana, etapas del sueño en azules/violeta/rosa, Body Battery según carga, zonas de pulso de azul a rojo.
- Actividades recientes: 3 y «Ver todas (N)» / «Ver menos».

## v12.9 (20/12): más color solo en Comida

- Pedido del dueño: Comida es la única pantalla con varios colores. Un color por macro: proteína coral, carbohidratos ámbar, grasa violeta, calorías verde (`--m-*` en app.css, solo con `body[data-tab=Comida]`). En Comida `--ok` pasa a coral. El resto de la app sigue en azul.

## APK de prueba que se actualiza solo (20/12)

- El APK «Gym Prueba» ya no lleva la app adentro: abre https://abrownr4-sys.github.io/Gimnasio/ (GitHub Pages de `flujo-inicial`, repo público), como el de Martin abre el suyo. Cada push se ve al abrir la app; el APK solo se reinstala si cambia lo nativo (apk/).
- Cambia el origen (de https://localhost a github.io): los datos de la app de prueba anterior no pasan solos. Se decidió empezar de cero.
- Commits con el correo privado de GitHub (`…@users.noreply.github.com`); el historial se reescribió para quitar el correo personal.

## v12.8 (20/12, copia aparte): «Mi configuración inicial» también con hoja

- Ajustes › Tu plan › «Mi configuración inicial» sale también con hoja (antes solo sin hoja). Sin respuestas dice «Empezar» y abre las preguntas; al aceptar (`bnTerminarHoja`) se guardan en `gym_perfil` y en `DATA.perfilPlan`, se mandan con `saveConfig { perfilPlan, dias, metaProteina }`, se prende «Elegir qué entreno cada día» y las metas de comida. No se vuelve modo sin hoja ni se toca lo anotado.
- La rutina del día con hoja (`sugeridaDia`): primero los ejercicios del plan que estén en el Catálogo de la hoja, luego los tuyos del mismo grupo, hasta los minutos que contestaste.
- **Script 9.3** (AppGym.gs, se entrega aparte): `saveConfig` guarda `perfilPlan` limpio (`perfilPlanLimpio_`) en el CFG del usuario y `getData` lo devuelve, para que lo vean sus otros celulares. Gana el más reciente (campo `f`). Con el 9.2 funciona igual, pero solo en ese celular. `SCRIPT_ESPERADO` sigue en 9.2.

## v12.7 (20/12, copia aparte): un solo color, azul 0 175 242

- Blanco y negro se veía feo: ahora hay **un acento**, `#00AFF2` (el que eligió el dueño). `--pri` es ese azul para rellenos, con texto oscuro encima (`--on-pri`). Para texto azul, `--pri-t` (en claro es `#006C96`, porque `#00AFF2` sobre blanco no se lee).
- Ya no hay color por rutina (v9.5): Push, Pull, Legs, Core y Trote usan el mismo azul (`--dia`, `--c` de los chips). diseno-v95 ahora prueba eso.

## v12.6 (20/12, copia aparte): IA con Claude o Gemini sin hoja, sin emojis y casi sin color

- **IA sin hoja** (`ia.js`): `iaLocal` hace todo lo que hacía el script (ia, comidaIA, etiquetaIA, fotoComidaIA, plan, debrief, memoria, troteIA, relojIA) con la clave del usuario. Mismos topes y candados de números que AppGym.gs. La memoria vive en `gym_ia_mem` (12 líneas).
- **Gemini o Claude** (Ajustes › Inteligencia artificial › Conexión): cada uno con su clave (`gym_ia_key`, `gym_ia_claude`), `gym_ia_prov` dice cuál contesta. Claude va con el SDK oficial (`vendor/anthropic.js`, esbuild de @anthropic-ai/sdk; se importa solo al usarlo), modelo `claude-opus-5-5`, effort low/medium y `fallbacks: 'default'` si se niega. Con hoja, la IA la sigue haciendo el script (Gemini).
- **Sin emojis:** se quitaron los 171; `EMOJIS_DE_ANTES = 0` en revisar.js.
- **Casi sin color:** paleta en grises (index.html); las variables de antes (--pri, --acc, --ok, --cyan…) siguen pero valen el color del texto. Solo `--bad` es rojo, para errores. `--gris`/`--gris2` separan series en gráficas.

## v12.5 (20/12, copia aparte): Ajustes limpio y una sola unidad de peso

- **Ajustes** en grupos (Tu plan, General, Entrenamiento, Avisos, Inteligencia artificial, Conexiones, Ayuda y datos), sin íconos ni colores; la carrera pasó a su propia pantalla (`abrirCarrera`). «Mi configuración inicial» va hasta arriba y ya no lleva dibujo de color.
- **Regla de diseño del dueño:** sin emojis y sin íconos de colores, casi sin color (ver ARQUITECTURA.md › Diseño). `revisar.js` falla si aparece un emoji nuevo; (en v12.6 ya no queda ninguno).
- **Unidad de peso única** (`ajuste('unidad')`, `unidadPref()` en app.js): se cambia en el kg | lb de cualquier ejercicio, en la regla, en el historial o en Ajustes, y cambia en toda la app. La otra unidad se ve chica abajo del número; en la regla, libras arriba y kilos abajo (la tuya en fuerte).
- Lo guardado no se reescribe: cada registro sigue con su unidad y se convierte al enseñarlo (`datosLocales` convierte una copia). Sin hoja, la primera vez toma la unidad de casi todo lo anotado (kg si no hay nada). Con hoja, sin elegir, cada ejercicio sigue en la suya.
- El peso del cuerpo sigue en kg; al anotarlo se ven también las libras.

## v12.4 (19/12, copia aparte): terminar sin guardar e historial

- **Terminar sin guardar** (`descartarSesion`, en historial.js): borra lo de esa sesión (guardado y a medias) y deja la rutina sin empezar. Si ya habías terminado otra ese día, esa se queda (`sesion().antes`).
- **Progreso › Historial** (`historial.js`): calendario y lista por día. Cada día se abre para corregir, agregar, borrar o cambiar de fecha entrenamientos, comidas, trotes y peso. Todo lo borrado trae «Deshacer».
- Sin hoja sale todo (`gym_local`); con hoja, solo lo que anotó ese celular (`gym_ses_`, 60 días) y se corrige con `undoById` + `saveExercise`, que el script ya conoce. Con hoja no se puede borrar un peso, solo corregirlo.
- La comida de otro día usa las pantallas de siempre: `COMIDA_DIA` es el día abierto en el historial.
- Sin hoja, el detalle de las comidas ahora dura un año (antes se borraba a los 60 días). La duración del entrenamiento queda en `gym_local.sesiones`.

## v12.3 (19/12, copia aparte): rutina completa, ejercicio en foco, ejercicios propios e IA

- **Entrenando** (`hoy.js`): `ver=''` es la rutina completa; con un nombre (o `'cal'`) solo se ve ese (`body[data-dia=foco]` esconde fecha, barras y pestañas). Al guardar sigue el que haces a la vez o regresa la rutina. Abrir otro ya no lo junta con el anterior.
- **A la vez / Agregar / Cambiar** usan la misma lista (`DIA.modo`: junto, agregar, cambio) con filtros por parte del cuerpo y equipo.
- **Nada fijo**: todo se cambia, mueve o quita, antes y después de empezar. «Siempre» y «No volver a ponerlo» viven en `gym_local.cambios` (solo sin hoja; con hoja se usa el bloque A/B de siempre). Rehacer la configuración inicial los borra.
- **Ejercicio nuevo** (`nuevo.js`): hasta 3 fotos + IA, o a mano. Sin hoja va directo a Gemini con la clave del usuario (`gym_ia_key`, solo en el celular, fuera del respaldo) y se guarda en `gym_local.propios`; con hoja usa `maquinaIA` y `nuevoEjercicio` del script 9.2 tal como está (las fotos van juntas en una).
- **Registrar de un toque** (`diaHecho`) y **todo de una vez** (`diaTodo`): queda lo planeado o lo que corrijas.
- Pendiente: probar la IA con una clave de verdad y fotos del gym (aquí está simulada). `DATA.ia` sigue apagado sin hoja: la IA de comida, audio y resumen todavía pide el script.

## v12.2 (19/12, copia aparte): Ajustes › Mi configuración inicial

- Enseña todas las respuestas de la bienvenida. Se cambia una (`abrirInicio(true, [preguntas])`) o se contesta todo otra vez; el plan nuevo se ve antes de aceptarlo.
- Arriba ya no dice «GYM» y el nombre: solo la fecha (y el peso del día fuera de Entrenar).
- Al rehacer se parte del plan actual y del último peso. Si te sales a medias no cambia nada. El historial y la rutina ya empezada de hoy se quedan.

## v12.1 (19/12, copia aparte; sin publicar): el día empieza con «¿Qué vamos a entrenar hoy?»

- **Flujo** (`hoy.js/.css`, dentro de Entrenar): tipo → músculos, rutina sugerida o una pasada → rutina con calentamiento, tiempos y hora de término → entrenar en pestañas (hasta 3 a la vez).
  Se prende con el ajuste `flujoDia`: de fábrica solo sin hoja. **Quien usa hoja sigue con la pantalla de siempre** hasta prenderlo en Ajustes. Registrar otro día también usa la de siempre.
- La rutina del día vive en `gym_rut_<día>`; las series, el peso y el guardado son los de siempre (`state`, `marcar`, `guardar`). Con dos a la vez, el descanso lo lleva la superserie de siempre.
- **Porcentaje** (`avanceRutina`): se mide contra los ejercicios que sugiere tu objetivo para ese día y tu tiempo (o tu rutina, si es más larga); cada uno cuenta por series. El calentamiento va aparte.
- **Sugerida y calentamiento** (`PLAN.sugerida`, `PLAN.calentamiento`): respetan equipo, molestias, nivel y minutos. Los ejercicios `lib` del catálogo son para elegir; el plan semanal no los pone.
- **Regla** (`regla.js`): para toda la app. Cada marca es el salto del equipo. Al recorrerla hacia los números grandes sube. Tocar el número abre las teclas. En iPhone el navegador no deja vibrar.
- Sin hoja, los grupos ya son Push, Pull, Legs y Core (antes, las sesiones del plan); el historial va por ejercicio y no se pierde.
- **APK de prueba** (`apk-prueba.yml`): cada subida a `flujo-inicial` deja «Gym Prueba» en Releases, con la app adentro (`apk/preparar-prueba.js`), otra identidad y firma solo de pruebas. No necesita internet ni toca el APK de siempre.
- Sin dibujo de movimiento (`sinAnim`): face pull, pájaros, press francés, encogimientos, plancha lateral, extensión de espalda y superman.

## v12.0 (19/12, copia aparte; sin publicar): bienvenida, claro y oscuro, y la app sin hoja

- **Bienvenida** (`bienvenida.js/.css`): 11 preguntas con dibujos y tu plan. Sale cuando no hay URL ni clave; quien ya usa su hoja entra por el enlace de la primera pantalla.
  Las respuestas quedan en `gym_inicio` (si se cierra, sigue donde iba). Ajustes › Tu plan › Rehacer.
- **Cálculos** (`plan.js`, puro y con pruebas): calorías, proteína, peso meta, rutina por días, tiempo, equipo, zonas y molestias. Menores de edad y casos médicos: sin recorte de comida ni peso meta.
- **Dibujos** (`figuras.js`): la figura es el contorno de `ANAT` deformado con tus datos; todo usa los colores del tema.
- **Sin hoja** (`local.js`): con la clave `local`, `apiPost` contesta desde el celular (`gym_local`) con la misma forma que el script. **Esos datos solo están en ese celular**: el respaldo de Ajustes los incluye, pero todavía no hay forma de restaurarlo.
  No hay logros, fotos, IA ni pareja sin hoja, y lo anotado no se pasa a la hoja si luego se conecta una.
- **Tema** (`tema.js`, en el `<head>`): automático, claro u oscuro en `<html data-tema>`. Ya no se usa `prefers-color-scheme` en los estilos; los colores están en `index.html`.
- Los días de la rotación salen de `GRUPOS3` (de `DATA.grupos` o Push/Pull/Legs). Pendiente: rediseñar Entrenar, Comida, Progreso y Músculos, que solo cambiaron de color.

## v11.6 (19/12, copia aparte; sin publicar): fallos al anotar y al entrar

- «Guardar ejercicio» sin ninguna ✓ ya no guarda la sugerencia como hecha: pregunta primero (`confirmarSinMarcar`).
- Números imposibles: tope en el teclado (`topeSerie`) y, si el peso es más de 2.5 veces el de la última vez, pide otro toque (`pesoRaro`).
- «− Serie» de una serie con ✓ se puede deshacer.
- Clave o URL mal escrita la primera vez: se puede corregir ahí mismo (`corregirConfig`).
- Récords, «Te toca subir peso» y trotes otra vez en fila: la clase `.rec` de las recetas ahora es `.rec.receta`.
- La etiqueta del esfuerzo cabe en el botón ✓. `.gitattributes`: LF también en Windows.
- Prueba: `tests/e2e/fallos-v116.prueba.js` (18 casos).

## v11.4 (03/12, en la rama; falta publicar): tus ejercicios arriba y editor de tu lista
- Entrenar ya no ordena por bloque A/B del catálogo (Martin no lo sigue y sus ejercicios quedaban hasta abajo: curl invertido era el 32 de 34).
  Ahora: «Tus ejercicios» (los hechos en las últimas 8 semanas, más frecuentes arriba; si empatan, el más reciente) y «Más ejercicios» plegado.
  Sin historial en un grupo: lo recomendado del plan, como antes. La ruta del día aceptada sigue primero.
- «✎ Ordenar» abre el editor: flechas para ordenar, ✕ para quitar, «Agregar» con sugeridos (hombro posterior en Pull; unilaterales,
  extensión de cuádriceps, pantorrilla sentado y nórdico en Legs; plancha lateral y Pallof en Core). Se guarda en el celular (`gym_mis`:
  `{ grupo: { orden, quitados } }`). Lo nuevo que empiezas a hacer se suma solo al final; lo que quitaste no regresa. «Volver al orden automático».
- «Siguiente» ya no abre ejercicios de «Más ejercicios». El rack de Hoy cuenta lo que sueles hacer por sesión (`porSesion`), no toda la lista.
- Prueba: `tests/e2e/mis-ejercicios-v114.prueba.js` (15 casos).

## v11.5 (07/12): complemento Garmin (no oficial)

- Lo que la Personal API no da lo trae el repo **privado** `garmin-complemento` (python-garminconnect 0.3.22, token cifrado en el repo,
  sin contraseña en GitHub, sin reintentos) y lo manda con la misma clave a la acción `complemento` de **Garmin.gs 1.3**.
- Hoja: **Complemento** (por día: Readiness, recuperación, Training Status, carga aguda/crónica, calor, umbral, economía, edad física, siestas,
  predicciones, Endurance/Hill), **Métricas** (récords, tenis, balance de 4 semanas, running tolerance, 1RM, totales, zonas de FC; con lo que mandó
  Garmin para que Claude lo lea) y **Detalle actividades** (zonas, clima y splits por km). Consulta `ids` para no pedir dos veces la misma actividad.
- Reloj (garmin.js): «Readiness y carga» bajo «Cómo vas» (del día que ves; lo lento, el último hasta ese día), «Tu forma» tras Condición y,
  en cada actividad, clima, barra de zonas y splits. Todo marcado «No oficial»; sin complemento no aparece nada.
- Los nombres de los campos se probaron con la forma que documenta la librería (`tests/complemento-ejemplo.json`).
- **Garmin.gs 1.4** (07/12, tras la primera corrida real): Garmin deja `dailyAcuteChronicWorkloadRatio` en null y `acwrPercent` es la posición
  en su barra → el ratio se calcula (aguda ÷ crónica); "NONE" (días sin Readiness, reloj nuevo) queda vacío y limpia lo ya guardado;
  Endurance/Hill (`overallScore` null) y Running tolerance (`[]`) dicen «Garmin aún no lo calcula»; balance con sus metas; splits de
  intervalos como V1, V2… (sin vueltas < 50 m) y se recalculan los ya guardados. Economía de carrera: Garmin no manda nada para su reloj.

## v11.3 (03/12): gráficas con números, tu semana del reloj, widget «Tu reloj» y avisos
- **Gráficas de línea** (`linea` en progreso.js, todas las de la app): un punto por día y recta entre puntos (la curva suavizada inventaba picos),
  el último valor escrito, el más alto y el más bajo marcados, promedio punteado (y la meta: sueño 7 h, pasos, cintura) y abajo **Mín · Prom · Máx** con fecha.
  Tocar o deslizar sobre la gráfica muestra la fecha y el número exacto (`tocarGrafica`). Cada gráfica escribe con su unidad (h, ppm, kg, cm, lb).
- **Barras** (`barras`): número arriba de cada barra y promedio punteado con su valor.
- **Reloj**: «Tu semana en el reloj» (7 días completos contra los 7 de antes: sueño, puntaje, HRV, FC reposo, Body Battery, estrés, pasos, min intensos;
  verde mejora / rojo empeora) y «Tus últimas 7 noches» por etapa con las horas y la meta de 7 h (en la pestaña Sueño de la gráfica).
- **Widget «Tu reloj»** (APK nuevo): Body Battery, sueño, HRV, pasos y Bien / Normal / Ve suave; al tocarlo abre Reloj (`gymmb://accion/reloj`).
- **Avisos** (Ajustes, con el reloj conectado): 10 pm «a dormir» solo mientras el promedio de 7 noches esté abajo de 7 h; domingo 7 pm tu semana del reloj.
  Ids 100–107 (canal `reloj`); los de proteína siguen en 80–86.
- apk.yml: la revisión de permisos ahora exige solo READ_WEIGHT (por eso falló la compilación de la v11.2, aunque el APK sí se firmó bien).
- Prueba: `tests/e2e/graficas-v113.prueba.js` (19 casos).

## v11.1 (02/12): el agente del reloj y tus músculos con lo que midió el reloj

Lo pidió Martin: "un agente que lea las gráficas del día que esté revisando o de ese mismo día y me diga cómo voy o qué me
recomienda, en los datos que desconozco". Y "el modo de los músculos… hacer un match con lo de la app a lo que registra el reloj"
(eligió: **la app manda en los músculos y el reloj suma**; Garmin.gs no cambia).
- **«Cómo vas»** (garmin.js, `lecturaReloj`): justo debajo de los 4 datos, lee el día que estás viendo (‹ ›) contra tu promedio de
  30 días: HRV (−10 % o más es mala señal), sueño (< 6 h mal, ≥ 7 h bien), FC en reposo (+4 ppm mal), Body Battery (< 50 mal,
  ≥ 75 bien), estrés > 50, pasos y la carga de tu sesión de fuerza contra tus otras. Con 2 señales malas de recuperación: «Ve
  suave»; sin malas y alguna buena: «Bien». **Qué te recomiendo** (hoy): lo que toca en el gym con esa recuperación (mismo peso y
  2–3 en reserva / normal / buscar +1 rep), dormir 30 min antes, los pasos que faltan en minutos, respirar si el estrés va alto.
  En un día pasado: «Lo que deja ese día» (cómo amaneció tu HRV al día siguiente y lo que midió el reloj de tu sesión).
- **Qué es cada dato** (`queEs`, `G_INFO`): se toca el nombre de cualquier dato (los 4 de arriba, cada renglón, las etapas del
  sueño, la gráfica, el «¿Qué es?» de cada punto) y sale qué mide, tu número contra tu promedio y rango de 30 días, qué es bueno
  y cómo mejorarlo, con «Ver 30 días».
- **IA a fondo** (script 9.1, `relojIA`): botón «✨ Que la IA lo analice a fondo». Le manda el día con el promedio de 30 días y los
  últimos 7 de cada dato, tu sesión de la app y la del reloj, tus trotes de la semana y lo que ya dijo «Cómo vas» (para no
  repetirlo); con tu perfil y tu memoria. Contesta título, resumen, 2–4 puntos, qué hacer y «Aprende» (un dato explicado).
  Se guarda por día en el celular (`gym_reloj_ia`, 14 días): volver a ese día no gasta otra consulta. Tope: 12 al día.
- **Tu sesión de fuerza** (`sesionFuerzaReloj`): los músculos salen de lo que anotaste (mapa chico, grupo, ejercicios, series y
  hora; de `resumen.fuerzaDias` o de la sesión de hoy en el celular) y el reloj suma minutos, pulso prom/máx, kcal, carga y
  efecto, con la carga contra tus sesiones de fuerza de 30 días. Se empata por día (y si hay dos, la más cercana a la hora en que
  empezaste); ya no se repite en «Actividades del día». Sin grabarla en el reloj, te dice que inicies «Fuerza» en tu Garmin.
  En **Músculos de hoy** sale «Tu reloj midió esta sesión» (te lleva al Reloj).
- Pruebas: `tests/e2e/reloj-v111.prueba.js` (25) y 2 del servidor en Gym-script (`relojIA` con una IA de mentira y su tope;
  `fuerzaDias`).

## v11.0 (02/12, publicada): Reloj en vez de Coach, sin brincos, traspaso en pareja

Lo pidió Martin: "solo uso comida y ejercicio", el chat nunca lo usó, la pantalla brincaba al anotar y el trote nunca lo anota.
- **Chat con el coach: fuera** (`coach.js` borrado; la plática vieja se borra del celular al abrir). Se quedan: el foco del día
  (1 llamada al día), el resumen al terminar la sesión (se ve en su ventana, `verResumenCoach`) y "Lo que tu coach aprendió de
  ti" en Ajustes (`abrirMemoria`, con ✕ para borrar).
- **Pestaña Reloj** (donde estaba Coach; solo con el reloj conectado): carátula con Body Battery (aro cian) y pasos vs tu meta
  (aro verde), ‹ › para ir de día en día, sueño por etapas, corazón (FC reposo/máx, HRV noche/7 noches/estado), energía y
  estrés, actividad (pasos, pisos, minutos intensos, kcal), respiración y SpO2, VO2 max y peso; 30 días del dato que elijas
  y todas las actividades con km, ritmo, FC prom/máx, kcal, efecto aeróbico/anaeróbico y carga. Progreso vuelve a 4 pestañas.
  Garmin.gs no cambió (desnivel y cadencia de cada actividad se guardan en la hoja pero `resumen_` no los manda: si Martin
  los quiere, es la 1.2 de Garmin.gs y hay que pegarla a mano en su hoja Garmin).
- **Trote lee del reloj** (`importarTrotesReloj`): cada carrera (running/treadmill/trail, ≤ 9:30/km) de 14 días se manda como
  trote `ga-<id>` con pulso; el script no la duplica y si ya llegó de Health Connect completa esa fila con el pulso. Arriba sale
  la última carrera en grande; "Anotar un trote a mano" queda plegado. Sin reloj (Aaron), Trote queda igual.
- **Sin brincos al anotar**: (1) la figura del ejercicio nacía 37 px más chica y luego crecía: cada serie marcada empujaba todo
  (ya trae su altura final); (2) `ANCLA` (entrenar.js): al volver a dibujar Entrenar, el botón que tocaste (o su tarjeta) se
  queda en el mismo lugar de la pantalla aunque la tarjeta suba a "Ahora" o aparezca la barra de la sesión.
- **«✓ Guardado»** 0.6 s sobre la tarjeta al terminar un ejercicio, y luego se va a "Hechos" y se abre el siguiente.
- **Traspaso en pareja**: al marcar cómo terminó tu serie (o al guardar tu ejercicio) la tarjeta pasa a la pestaña de Aaron con
  «Turno de Aaron» (y al revés, «Tu turno»). No pasa si él no lo hace hoy, ya lo terminó o va a la mitad de otro ejercicio.
- **IA por serie: apagada de entrada** (`iaSerie`, Ajustes). El motor ya calcula la siguiente serie con tus reps y tu esfuerzo; la
  IA solo volvía a elegir entre las mismas opciones 1–4 s después (de ahí que "el número cambiaba") y repintaba la pantalla. La
  meta por ejercicio del plan con IA ya no se muestra: la meta es la del motor, con los mismos números de las series.
- Pruebas: `tests/e2e/v110.prueba.js` (12: el ✓ no se mueve, sin llamada a la IA, «Guardado», traspaso de ida y vuelta y
  cuando Aaron va en otro ejercicio) y `garmin-v109` reescrita (24, con el trote del reloj).

## Animaciones (v10.7, 26/11)

Revisadas las 52 variantes con `herramientas/galeria-animaciones.js` (abajo, subiendo, arriba, bajando). Arreglos:
- Ritmo: la subida arranca suave (antes salía de golpe) y llega frenando; al apretar, el músculo se infla un poco y regresa.
- Sentadilla goblet o con mancuerna: la pesa va al pecho y ya no sale el rack con la barra en la espalda.
- Curl femoral sentado: ahora sentado, con el cojín sobre el muslo y el rodillo detrás del tobillo (antes salía acostado).
- Remo en máquina de placas: pecho contra el cojín, torso quieto y manijas que cuelgan de una palanca (antes un cable raro al piso).
- Paseo del granjero: camina de verdad (paso continuo, un pie siempre en el piso) y no cuenta repeticiones.
- Aperturas en máquina: los codos se juntan frente al pecho (antes casi no se movía).
- Pantorrilla: más recorrido del talón.
Las demás se revisaron y se quedan igual. 6 pruebas nuevas en `tests/animaciones.test.js`.

## Cómo publicar (cuando Martin diga "publica")

**Regla nueva (11/11): `main` solo avanza a un commit con "Pruebas" en verde.** Se sube la rama, se espera el verde en GitHub en
ese commit y entonces se adelanta `main` (el 08/11 se publicó con pruebas rojas por empujar rama y `main` a la vez).
`pruebas.yml` (Gym y Panel) ya trae el trabajo `publicar`, que publica la página solo si las pruebas pasan; manda cuando
Martin cambie **Settings › Pages › Source a "GitHub Actions"** en cada repo (mientras, GitHub publica `main` por su cuenta y
el trabajo solo avisa). En Gym-script, "Publicar script" corre las pruebas del servidor antes de `clasp push`.

Publicado: script 9.0 y Panel 1.8 (11/11); Gym v10.7 (animaciones, 26/11) y v10.8 (orden del código, 26/11). Nada pendiente.
Orden cuando haya cambios:

1. Gym-script: rama → `main`. Primero el script (si la app pide un `SCRIPT_ESPERADO` nuevo).
2. Gym: rama de trabajo → `main`. Al abrirla, el celular baja la versión nueva completa y recarga una vez.
3. Panel: rama → `main`.

✅ Script de Comidas con clasp (03/11): propiedad `CLAVE` puesta y `COMIDAS_SCRIPT_ID` en `Gym-script/.github/workflows/comidas.yml`.
Se publica solo desde Panel/main (cada 3 horas o a mano, "Publicar Comidas (Panel)"): nunca pegarlo a mano.
✅ Panel 1.7 (04/11): hábitos, objetivos de la semana, revisión del domingo y avisos (Panel.apk nuevo); script de Comidas 2
(pestañas Hábitos y Objetivos); Gym-script manda `resumen.diasSemanas` para la revisión.

## Revisión de arquitectura (11/11): qué se hizo y qué sigue

1. ✅ Publicar solo con pruebas en verde (ver "Cómo publicar"). Falta el clic de Martin en Pages (Gym y Panel).
2. ✅ Límite de intentos de clave (script 9.0 + Gym v10.6 + Panel 1.8): tras 10 claves equivocadas en 15 min se bloquea la
   entrada 15 min. Como Apps Script no dice de qué celular viene cada llamada, las apps mandan un identificador al azar de su
   celular (`d`; `gym_disp` / `pan_disp`): los que ya entraron con la clave buena quedan recordados (huella en
   `CFG_<clave>.disp`, hasta 12) y siguen entrando durante el bloqueo; así nadie puede dejar a Martin fuera de su app
   mandando claves malas. Un correo de aviso al día. Falta lo mismo en el script de Comidas (Panel) y en Finanzas.
3. ✅ Recetas y productos (script 9.0 + Gym v10.6): de la Propiedad `NUT_<clave>` (9 KB: se borraban productos y a las recetas
   les desaparecían ingredientes; la app además cortaba a 40) a la pestaña oculta `_nutricion` de la hoja de cada quien.
   Hasta 300 productos y 40 recetas; si sobran, nunca se quita un ingrediente de receta (`NUT.recortarProductos`). La
   Propiedad se sigue leyendo hasta el primer guardado con la 9.0 y se queda como respaldo.
4. ✅ Pruebas del servidor: `Gym-script/tests` (26: `servidor.test.js` y `panel.test.js`) sobre un Google de mentira.
   Encontraron un defecto leve (acciones `constructor`/`toString` contestaban ok con clave válida), ya corregido en la 8.9.
5. ✅ Panel lee Gym en una llamada (`panel`, script 8.9) con lo de hoy ya decidido por Gym, y hay contrato entre los dos
   repos (`Gym-script/tests/contrato-panel.json` → copia en `Panel/tests/contrato-gym.json`). Falta lo mismo para Finanzas
   (su repo no estaba en la sesión).
6. ✅ (26/11, publicado en la v10.8) Ordenar el código de la app Gym, sin cambiar lo que se ve (ver **ARQUITECTURA.md**):
   (a) **revisión de tipos de toda la app** (`tsconfig.json`, TypeScript solo revisa) en GitHub: de 560 avisos a 0 sin
       cambiar lo que hace la app; atrapa nombres mal escritos entre archivos y argumentos de más. No había errores reales;
   (b) **`ALMACEN`** (app.js): las 50 claves del celular con lo que guarda cada una; revisar.js falla si se usa una sin anotar;
   (c) **módulos ES: no por ahora** (razones y orden en ARQUITECTURA.md); la revisión de tipos da casi el mismo beneficio;
   (d) `comida.js` → `comida.js` + `comida-buscar.js` + `comida-foto.js`; `progreso.js` → `progreso.js` + `maquina.js` +
       `ruta.js`. `comparar-pantallas` contra la v10.6: idéntico (salvo ruido de tiempos conocido).
   Herramienta nueva: `herramientas/mapa.js` (quién usa a quién; y `cortes` para partir un archivo sin romper la carga).
   Lo que sigue para ordenar más está al final de ARQUITECTURA.md.

## v10.5 (publicada 08/11): porciones de varias piezas, tu licuado con tus productos y buscador fluido

- Open Food Facts (y etiquetas) con porción de varias piezas ("2 piezas (62 g)", "3 galletas"): ahora también traen **1 pieza**.
  Antes "1 mantecada" y "Guardar y agregar 1 porción" contaban la porción entera (2 piezas: el doble de calorías).
  `NUT.piezasDePorcion`; `cantidadDeTexto` prefiere la pieza; "Revisa el producto" dice cuánto es 1 pieza y agrega una.
- Producto sin porción y escribiste cuántas ("1 mantecada"): se queda en 100 g pero avisa que pongas los gramos (`NUT.diceCuantas`).
- Lo que ya se guardó como producto con la porción vieja no cambia solo: se corrige volviéndolo a buscar o editando la cantidad.
- Pruebas: 3 en `nutricion.test.js` y `tests/e2e/mantecada-v105.prueba.js` (7).
- Receta (licuado y cenas): cada ingrediente dice de dónde salen sus macros (USDA/Básico «genérico», Tuyo, Tu etiqueta,
  Open Food Facts) y su marca. Desde ⇄/＋ hay «📷 Foto de la etiqueta o código de tu producto», y un producto de Open Food
  Facts o de foto elegido desde la receta queda EN la receta («Guardar y usar en la receta»; antes se guardaba y ya). `PARA_RECETA`
  caduca a los 15 min y una búsqueda normal lo borra. El botón general «Foto o código» ahora es `abrirCamaraSola`.
- Beta-alanina en el catálogo (`b:beta-alanina`, 0 kcal, 5 g / 1 scoop 3.2 g; se encuentra como beta alanina, betaalanina).
  El licuado de cada quien no cambia solo: se agrega con ＋ en la receta.
- Pruebas: `tests/e2e/licuado-v105.prueba.js` (9).
- Buscador fluido: la hoja se pinta una vez y al escribir solo cambia `#busRes` (`refrescarResultados`, 70 ms); la lista de
  alimentos se arma una vez por búsqueda. Antes cada tecla repintaba la caja de texto (Android cortaba lo que el teclado
  escribía y borrar se sentía raro) y un repintado pendiente podía tapar la pantalla de cantidad. `buscador-v105` (6).

## v10.4 (publicada 05/11): arreglos de la auditoría (3, 5, 6, 7, 8, 9)

- Tope de tiempo en todas las llamadas a la hoja (120 s) y en la subida de la cola (60 s); se reintenta sola.
- Guardado persistente al abrir; miniaturas con CORS primero (`bajarMedia` en `sw.js`).
- Zona de toque de ~44 px en enlaces y el ▶ de técnica; etiquetas en la lista de la gráfica, las fechas y la nota de hoy.
- Fuera datos personales del repo (comentario de `trote.js` y detalles de comidas en este archivo) y código sin uso.
- Pruebas: `tests/sw.test.js` (3) y `auditoria-v104` (6; fallaba en la v10.3). `comparar-pantallas` contra la v10.3: lo único
  distinto son las etiquetas nuevas (`aria-label`).

## v10.3 (publicada 05/11): la plantilla queda vigilada

- `revisar.js` (corre en cada push) falla si alguien vuelve a armar HTML a mano (`innerHTML = '…<…'`), usa `esc()` fuera de
  `app.js`/`coach.js`, o mete texto con comillas o `<` dentro de `${…}`. Se probó metiendo a propósito los dos errores de la v10.1.
- El ícono de Coach de la barra también pasó a la plantilla (se ve igual; lo confirmó `comparar-pantallas`).

## v10.2 (publicada 05/11): toda la app con la plantilla

- `series.js` (series, menú ⋮, cambiar ejercicio, superserie, teclados, pareja) y `comida.js` (buscador, recetas, tupper, cenas,
  etiquetas, producto, metas) con la plantilla. **Ya ningún archivo arma HTML a mano**: lo que queda con `'<…'` son cierres de
  etiquetas, íconos fijos y el formato del chat (que escapa primero). Comparado contra la v10.1: idéntico.
- **`herramientas/comparar-pantallas.js`**: saca una versión de git (`HEAD` por defecto), corre las MISMAS pruebas de pantalla
  contra esa y contra la carpeta, registra todo lo que se pinta y enseña las diferencias (sale con error si hay). Úsala en cualquier
  cambio que no debe verse distinto. Ruido conocido: la barra del descanso (ya se ignora) y a veces el anillo en comida-v97.
- Arreglo: cerrar el buscador justo después de escribir (o cuando terminaba de cargar el catálogo) daba un error
  («Cannot read properties of null»): la repintada pendiente ya revisa que siga abierto.
- `plantilla.prueba.js`: 18 hojas y teclados más (28 casos).

## Auditoría (05/11, v10.3) — ✅ todo resuelto salvo 2 (2FA, Martin) y 10 (detalles de la compilación del APK)

Prioridad alta:
1. ✅ Consejo entre series sin respuesta el 20 % de las veces: script 8.7 publicado el 09/11 (ligero primero). Revisar la
   pestaña IA en unos días.
2. 2FA en GitHub: el APK carga la página de Pages y tiene acceso a Health Connect y avisos; quien entre a la cuenta de GitHub
   controla lo que corre en el celular. Pasa de "opcional" a recomendado.
Prioridad media:
3. ✅ v10.4: la subida de la cola no tenía tiempo máximo (se quedaba en "Subiendo…"). Ahora `apiPost` corta a los 120 s
   (`LIMITE_API`) y la subida a los 60 s (`LIMITE_SUBIDA`) con AbortController; se reintenta sola a los 20 s.
4. ✅ Cerrado (09/11): FC fácil ≤ 150, ritmo fácil 6:50/km y el clima de Hermosillo son de Martin, y **solo Martin usa el
   trote** (decisión suya): se quedan así. Si otra persona empieza a usar el trote, pasarlos a Ajustes.
5. ✅ v10.4: datos personales en el repo público (el comentario de calibración de `trote.js` y detalles de comidas de días
   reales en este archivo) quitados. El historial de git los conserva.
6. ✅ v10.4: la app pide guardado persistente al abrir (`pedirGuardadoPersistente`) y el service worker baja las miniaturas
   con CORS primero (`bajarMedia`; solo si el sitio no lo permite van "opacas", que Chrome cuenta como ~7 MB cada una).
Prioridad baja:
7. ✅ v10.4: zona de toque invisible de ~44 px en todos los enlaces y el ▶ de técnica (`::after` en `app.css`, no mueve nada);
   etiquetas en la lista de la gráfica de fuerza, las fechas (carrera, bienvenida, otro día) y la nota de hoy. Los ejes de las
   gráficas siguen a 10 px (más grandes se encimarían).
8. ✅ v10.4: quitados `ajustarItem` y las variables `jsq(…)` sin uso (la de `cuerpoEjercicio` sí se usa y se queda).
9. ✅ v10.4: el comentario de `regGuardar` ya dice lo que hace (borra por antigüedad, 120 días).
10. APK: sin `package-lock.json` (las dependencias de las dependencias pueden cambiar entre compilaciones) y las acciones de
    GitHub van por etiqueta (@v4), no por commit.
11. ✅ Revisado (09/11): un lote reenviado no duplica. Series, trotes y fotos buscan su `uid` ("ya estaba"); peso, proteína,
    cintura, salud, comidas y configuración sobrescriben el día; `logError` ignora el mismo mensaje por 10 min.
Lo que está bien: todo el HTML escapado por la plantilla (vigilado), CSP en Chrome, lista blanca de acciones, links filtrados,
clave en el cuerpo (no en la URL), sin secretos en el repo, firma del APK verificada, service worker todo o nada, una sola capa de
guardado con limpieza al llenarse, cola con reintentos. Carga ~0.2 s, cada pantalla se pinta en ~1 ms, ~1,200 nodos, 34 KB de
localStorage; todos los botones con nombre y sin desborde horizontal.

## Script 8.8 (publicado 11/11): reintentar el ligero antes del completo

- Pestaña IA del 10/11 con la 8.7: el consejo entre series contestó **18 de 18** (antes 11 de 23 sin respuesta), casi todos en
  < 2 s; 2 se salvaron con el reintento. Falló el plan cuando el ligero dio 503 y se fue al completo (125 s; la app espera 45 s);
  lo mismo comida el 07/11 (193 s).
- 8.8: `IA.modelos` y `IA.rapidos` = ligero, ligero (reintento a los 0.7 s), completo, flash-latest. `IA.plan` = solo el ligero
  con su reintento: si falla, la app sigue con sus reglas. Simulado: el plan del 10/11 contesta en ~9 s; con todo saturado se
  rinde a los ~4 s; comida del 07/11 en ~3 s.
- Revisar la pestaña IA en unos días.

## Script 8.7 (publicado 09/11): el ligero primero en todo

- Segunda revisión de la pestaña IA (05–08/11): el 05/11, **11 de 23** consejos entre series sin respuesta (4 tardaron de 1.5 a
  4 min en fallar); el plan falló 3 de 3 ese día y luego tardó 15 s–2 min; el resumen volvió a fallar. Comida bien (1–3 s).
- `IA.modelos` ahora es ligero → completo → flash-latest (antes el completo primero). Consejo entre series (`IA.serie`): solo el
  ligero con un reintento a los 0.7 s y sin empezar otro intento pasados 7 s (la app lo espera 12 s). Plan: tope de 30 s.
- Probado con una simulación del script (modelos falsos con los tiempos de la pestaña IA): el consejo contesta en 1.5–3.4 s o
  se rinde a los ≤ 8 s, ya no a los minutos. Publicado el 09/11 ("Publicar script" en verde: clasp, versión y prueba de respuesta).
- Después de publicarlo: revisar la pestaña IA en unos días.

## Pestaña IA: primera revisión (05/11, datos del 02 al 04/11)

- **Comida, fotos y etiquetas con el ligero primero (v9.7) van bien de tiempo**: desde el 03/11, 7 consultas, 6 contestaron en
  1–17 s (casi todas en 1–3 s); 1 falló porque los 3 modelos estaban ocupados y al reintentar contestó en 1 s. Antes (02/11) las
  etiquetas con el completo tardaban 88–280 s. Calidad: una estimación por foto del ligero salió con la proteína inflada.
- **El modelo completo casi nunca contesta**: 429 (se acabó la cuota del día) o 503 (mucha demanda). Cuando da 503 tarda en fallar
  y ya no queda tiempo para el ligero.
- **El consejo entre series ("serie") sufre**: sigue probando primero el completo. 49 consultas el 03 y 04/11: 10 sin respuesta
  (20 %) tras esperar 25–155 s, y varias que sí contestaron tardaron 20–60 s (el consejo llega cuando ya hiciste la serie).
  Lo mismo con plan (10–30 s), chat (18–22 s) y el resumen de la sesión (1 falló).
- Propuesta (falta el sí de Martin; es en Gym-script): ligero primero también en serie, plan, chat y resumen, y el completo
  solo de respaldo; o en "serie" solo el ligero con tope corto. Volver a revisar la pestaña después.

## v10.1 (publicada 05/11): plantilla en Comida, Entrenar y Progreso

- `app.js` (aviso de abajo y errores de la hoja), `comida-dia.js`, `entrenar.js` y `progreso.js` (Músculos y gráficas incluidos)
  con la plantilla. Martin pidió los 3 de una vez.
- **Comparación nueva** (más completa que estados a mano): se corren las pruebas de pantalla registrando cada HTML que la app
  pinta (innerHTML / insertAdjacentHTML), con la versión anterior y la nueva, y se comparan por archivo de prueba. Dos corridas de
  la misma versión difieren solo en 2–4 pintadas (la barra del descanso y una carrera del anillo): ese es el ruido.
- Dos trampas nuevas (las detectaron las pruebas): un texto con comillas dentro de `${…}` también se escapa
  (`${ojo ? ' class="grande"' : ''}` salía `&quot;`: usar ``html` class="grande"` ``), y `html`a` + html`b`` dentro de un ternario
  de otra plantilla sale como texto. `plantilla.prueba.js` revisa Comida, Entrenar, Progreso y Músculos.
- Arreglo: en "¿Quién lo hace normalmente?" (pareja) una variable local `on` tapaba `on()` y los 3 botones no hacían nada.

## v10.0 (publicada 05/11): plantilla en Ajustes

- `ajustes.js` completo con la plantilla: bienvenida, Ajustes, Diagnóstico (Lo que falló ya la usaba). Los íconos de Ajustes
  (`svgA`/`AIC`) ya son `crudo(…)`; tarjetas repetidas con `tarjeta(…)`. Comparado contra la v9.9 en 51 estados (navegador y APK,
  datos normales y raros): idéntico. La prueba de la plantilla ahora es `plantilla.prueba.js` (crece con cada archivo).
- Después de v9.9 sigue v10.0 (como de v8.9 a v9.0); nada compara `VERSION_APP` como número.

## v9.9 (publicada 04/11): plantilla en 3 archivos y avisos de Comida

- **Plantilla ``html`…` ``** en `coach.js`, `trote.js` y `sesion.js` (todo lo que pintan). Comparado contra la v9.8 en 38 estados:
  con datos normales el HTML sale idéntico carácter por carácter; con datos raros lo único distinto es la fecha de las salidas de
  trote (`t.d`), que antes iba sin escapar. Prueba `plantilla`.
- **Ojo al pasar más archivos**: ``html`a` + html`b` `` ya es TEXTO (un `+` de dos plantillas da un string); si eso se mete en otro
  `${…}` se escapa y sale "<div…" en pantalla. Lo que se arma en varios pedazos y va dentro de otra plantilla: `crudo(…)`.
  La prueba `plantilla` revisa que no salgan etiquetas como texto.
- **Avisos de Comida** (`avisosItem` en `comida.js`): una receta o un tupper se revisa ingrediente por ingrediente con sus gramos
  (antes el total, sin gramos: un licuado de más de 60 g de proteína salía "¿es algo seco o en polvo?"); tus recetas y el tupper no se
  marcan por pasar de 900 kcal (lo de la IA sí). `NUT.revisarMacros(m, gramos, nombre)`: si el nombre dice polvo/seco/whey/scoop,
  mucha proteína por gramo es lo normal (las otras revisiones siguen). Prueba `comida-v99`.
- Mi licuado: Martin ajusta las cantidades en Comida › Mi licuado (pendiente: pesar los ingredientes).
- ✅ Comidas de la IA que no cuadraban: corregidas en la hoja el 04/11 con el sí de Martin (pestañas Comidas y Peso diario).
  En el celular esos días siguen con lo viejo; si se editan ahí, el celular vuelve a mandar sus números a la hoja.
- Al corregir la hoja a mano: leer el renglón JUSTO antes de escribir (el 04/11 se escribió un renglón abajo y hubo que regresarlo).

## v9.8 / script 8.6 / Panel 1.6 (publicado 03/11/2026)

- **Service worker todo o nada**: los archivos de la app salen SOLO del caché de su versión; una versión nueva se baja
  completa en `install` cuando cambia `VERSION` de `sw.js`. Ya no se pueden mezclar archivos de dos versiones.
- **Contraste** (`CSS_V98`, ahora al final de `app.css`): textos chicos y botones activos ≥ 4.5:1 en claro y oscuro
  (prueba `contraste-v98` revisa 10 pantallas en los dos temas).
- **Escapado**: prueba `escapar-v98` mete HTML en todo lo que viene de afuera (hoja, IA, catálogo) y revisa 15 pantallas.
- **app.js partido** (mismo código, revisado sentencia por sentencia): `app.js` (núcleo: utilidades, APK, configuración,
  cola, arranque, `VERSION_APP`, `SCRIPT_ESPERADO`), `entrenar.js`, `series.js`, `sesion.js`, `trote.js`, `comida-dia.js`,
  `coach.js`, `progreso.js`, `ajustes.js`, `inicio.js` (acciones y `arrancar()`, va al último). Los estilos que se metían
  con JS (`CSS_V53…CSS_V98` y los de `comida.js`) están en **`app.css`** (estilos calculados idénticos en 10 pantallas × 2 temas).
  Nada de lo que corre al cargar usa algo de un archivo posterior; si se agrega código "suelto" (fuera de funciones),
  cuidar el orden de `index.html`.
- **Una sola capa de guardado**: solo el bloque `LS` de `app.js` toca localStorage (`LS.claves()` para recorrer).
  `revisar.js` falla si otro archivo lo usa directo, o si `sw.js` no guarda algo que carga `index.html`.
- `catalogo.py` verifica la huella sha512 del paquete npm `tempo-food-db` (si cambia, no toca el catálogo).
- Script 8.6: si la celda W1 del Catálogo está vacía escribe "Tempo" (con nota de cómo llenarlo).
- Panel 1.6: semana de carrera igual que Gym (descarga, víspera y día de carrera descansan); la fecha sale de Gym.
  Sin `onclick` en texto (`clic('fn', …)` / `alEscribir`), sin script en línea, y en Chrome CSP con `script-src 'self'`.
  `Comidas.gs` lee la clave de Propiedades del script (`CLAVE`), con la línea del código como respaldo.
- CSP en el APK de Gym: **no se puso**. Solo podría llevar `'unsafe-inline'` (el puente de Capacitor es un script en línea),
  y así no frena el JS inyectado, que es el riesgo real; a cambio, si bloquea algo de Capacitor, se rompen Health Connect,
  avisos o widgets sin poder probarlo aquí. Lo que sí protege (todo escapado + prueba `escapar-v98`) ya está.

## v9.0 / script 8.0 (publicado 30/10/2026)

App y script van juntos: al publicar, adelantar `main` de Gym **y** pasar la rama del script a `main` de Gym-script.

- Buscador tolerante (`NUT.buscar`): ignora porciones ("rebanada", "scoop", "dos"), sinónimos ("coca" → refresco de cola),
  corrige errores de dedo con el vocabulario del catálogo, no exige todas las palabras. 7 platillos nuevos en `BASE` (chilaquiles, taco de asada…).
- IA de comida: modelo completo pensando (bajo), con reglas de porciones en el prompt ("1 rebanada" ≈ 110 g, nunca la pizza entera)
  y memoria de 6 h para lo mismo escrito igual; tope de tiempo entre modelos. La app enseña sugerencias del catálogo mientras
  piensa, los segundos que lleva, espera 30 s y si la respuesta llega tarde (hasta 1 min más) la muestra sola.
  Si tarda > 15 s lo anota en Errores ("Aviso: …") para medir. (Martin prefirió precisión a velocidad: no usar el modelo ligero.)
- Cantidad desde el texto (`NUT.cantidadDeTexto`): "4 rebanadas de pizza" → 4 × 107 g; "150 g" tal cual; "media taza" = la porción de 1/2 taza.
- Arreglo: tocar una sugerencia en la tarjeta de la IA no abría nada (la hoja se pintaba escondida).
- Hoja Comidas: recetas y tupper van un renglón por ingrediente con la columna nueva "Parte de"; el script los vuelve a juntar
  al mandarlos a la app (`juntarPartes_`). Recetas de antes sin ingredientes: si la receta no cambió, se sacan de ahí.
- Pendiente después de publicar: revisar en Errores los "Aviso: la IA de comida tardó…" para ver si sigue lenta y con qué modelo.

## v9.2 / script 8.2 (publicado 30/10/2026)

- Etiqueta + nota: la IA (`etiquetaIA_`, `fotoIA_`) solo copia la tabla (declarada por 100 g / porción / ambas, porción en g y piezas,
  porciones por envase, columna "por envase", contenido neto) y lo que dijiste (`consumo`); **todas las cuentas en la app**
  (`NUT.leerEtiqueta`, `gramosDeConsumo`, `gramosDe`). Si falta el envase y pides todo/la mitad, la vista previa lo pide.
- Vista previa (`abrirEtiqueta`): cantidad en g/ml, piezas, porciones o parte del envase con macros al instante; actualiza el
  producto si ya lo tienes (`NUT.mismoProducto`); 📷 en el Registro inteligente (foto + lo escrito) y texto de tabla pegado.

## Comida: lo que falló con datos reales (revisado 02/11) — puntos 1–6 hechos y publicados (v9.3 / script 8.3)

Encontrado en la hoja (Comidas y Errores):
- **Proteína inflada**: un guisado con soya en el buscador eligió *Soja (Soya) Frijol, Proteína* (proteína de soya SECA,
  47.6 g/100 g) y casi quintuplicó la proteína. Y la IA puso a una grasa 2 veces su peso en proteína (imposible).
- **Catálogo mexicano con fichas engañosas**: *Leche De Vaca, Entera* trae 29 g de proteína y 504 kcal por 100 g (es leche en polvo).
  No hay mantequilla en los básicos; "pan birote" no encuentra el bolillo.
- **La IA sigue tardando** con el modelo completo (2 veces en un día). No hay ningún
  "Aviso: tardó" (o contesta rápido o no contesta), así que falta saber dónde se va el tiempo.
- **Etiquetas difíciles**: el galón de leche trae la información escrita en renglones (no en tabla) y en superficie curva.

Mejoras propuestas (en orden):
1. **Revisión de sentido común antes de agregar** (app): proteína + carbos + grasa no puede pasar del peso; kcal ≈ 4P+4C+9G;
   más de 40 g de proteína en un solo alimento del catálogo pide confirmar. Lo que no cuadre sale marcado para corregir.
2. **Catálogo más seguro**: fichas que por sus números son secas o en polvo (P+C+G > 80 g por 100 g sin decir "polvo/seco/deshidratado")
   se marcan "seco o en polvo" y bajan en la búsqueda. Básicos nuevos: mantequilla, frijoles con soya (refritos con soya
   texturizada), sinónimos birote/telera → bolillo, atún en lata por marca (Mazatún, Dolores, Tuny) por lata.
3. **"El dato que sé manda"**: escribir "lata de atún Mazatún con 12 g de proteína" → la IA respeta los 12 g y estima lo demás;
   cada cosa de la respuesta se puede tocar para corregir gramos, proteína, carbos, grasa y kcal (hoy solo ±2 g de proteína) y confirmar.
4. **Medir la IA**: el script anota cada consulta (duración, modelo que contestó, modelos que fallaron) en una pestaña "IA";
   con eso se decide el orden de modelos. Si un modelo del arreglo ya no existe, se quita.
5. **Etiquetas difíciles**: hasta 3 fotos de la misma etiqueta (galón: frente, costado, atrás); el texto en renglones
   ("Contenido energético 61 kcal, proteínas 3.1 g…") ya se acepta; "galón" = 3,785 ml como envase; y un formulario corto para
   escribir los números de la etiqueta a mano cuando la foto no sirve.
6. ✅ **Corregido en la hoja** (Martin lo pidió) lo de ese día. En el celular ese día sigue con lo viejo hasta que se borre o se
   edite (la hoja ya está bien).

## v9.4 / script 8.4 / Panel 1.5 (publicado 02/11/2026): los 7 de Comida

1. Tocar algo de "Hoy comiste" → corregir (½, ×1½, ×2, cantidad o cada macro) o quitar (`abrirItemDia`). Va a la hoja al guardar.
2. "Sueles comer en …": lo que anotaste 2+ veces en esa comida en 3 semanas y hoy falta (`sugerenciasHora`).
3. "📅 Repetir una comida de otro día" (últimos 7 días, por comida). Las recetas se recalculan con la receta de hoy.
4. Aviso a las 9 pm si faltan o sobran más de 350 kcal (id 96, interruptor `avisoKcal` en Ajustes).
5. Mantenimiento real = kcal promedio registradas − cambio de peso × 1,100 (`NUT.mantenimientoReal`): en Metas, en Panel
   (`metasGym.mantReal`, con 5+ días) y en el reporte del domingo.
6. "💾 Guardar como receta" lo que contestó la IA: cada cosa queda como producto y la receta sale en Mis comidas (se quita con Editar).
7. Cosas de más de 900 kcal salen ⚠️ en el día y en la respuesta de la IA.

## v9.5 (publicada 03/11 con la v9.6): diseño y textos

- Un solo color para lo que se toca (`--act`: cian #0E7490 en claro, #22C3E6 en oscuro, contraste ≥ 4.5:1); el color del día
  (`--dia`) solo en el nombre grande, el rack y las pestañas de grupo. `--rut` ahora es el color de acción (`CSS_V95`).
- Textos: "✓ Guardado", "Ejercicios hechos hoy", "Recomendados para hoy / Otros ejercicios del plan", "Lo importante hoy",
  "Alternado", "Sube peso" (en la línea de abajo), sin RIR ni "reserva"; encabezado con lo que trabaja el día (sin "bloque").
- Músculos: `zn()` corto y `znL()` con el técnico entre paréntesis (solo al mostrar; claves sin cambio).
- "Siguiente · Empezar" en la primera tarjeta pendiente (no en modo sencillo, ni con algo abierto o en curso, ni en la búsqueda).
- Pareja: con la tarjeta abierta no se repite "Tú 0/4 · …" (está en las pestañas).
- Arreglos: "Descartar" de la IA ya se ve como botón secundario; la Ruta de hoy ya no se sale de la tarjeta.
- El documento "CAMBIOS v8.4" de otro chat era sobre la v8.3: NO aplicar sus archivos (borraría v8.5–v9.4).

## v9.6 (publicada 03/11 con la v9.5): color del día y animaciones

- Colores del día: Push naranja, **Pull rojo**, Legs amarillo, Core verde, **Trote cian**. La pesa de Entrenar en la barra de abajo
  es lo único de la barra con el color del día (`#nEntrenar`); lo demás sigue en el color de acción.
- Animaciones revisadas con una galería de las 32 (abajo, subiendo, arriba, bajando). Arregladas: **fondos** (antes quedaba hincado
  en el piso; ahora cuelga de las barras, codo atrás a ~70–90° abajo y casi estirado arriba, pecho inclinado, cojín de la asistida
  que sube con la pila), **búlgara** (pie de atrás en el banco) y **crunch en máquina** (sentado, el torso se enrolla). Con pruebas.

## v9.7 / script 8.5 (publicado 03/11)

- Animaciones: pantorrilla con más recorrido, aperturas en máquina (las manos llegan al centro), granjero caminando,
  curl de muñeca de cerca (`caja` = viewBox por familia) y 3 nuevas: press de pecho sentado, fondos en máquina sentado, remo T.
- Comida: en la respuesta de la IA, − / + cambian la PORCIÓN (piezas o gramos) y todo sube parejo (antes subían la proteína
  de 2 en 2 y salía "las calorías no cuadran"). Platillos con ingredientes editables (cambiar gramos, quitar, agregar del
  catálogo); se guardan con sus ingredientes (un renglón por ingrediente en la hoja). `NUT.escalarItem/sumarIngredientes`.
- Script: IA_COMIDA e IA_FOTO devuelven `piezas`, `g_pieza` e `ingredientes`; comida, fotos y etiquetas usan primero el modelo
  ligero (la pestaña IA mostró al completo con 429/503 y respuestas de 90–280 s). Revisar la pestaña IA en unos días (✅ primera revisión 05/11, arriba).

## Pendientes de la app (refactor y auditoría)

1. ✅ v9.8: partir `app.js`, `app.css`, una capa de guardado, contraste, service worker todo o nada, hash del catálogo, Tempo.
2. ✅ (v10.2) Todas las pantallas con la plantilla ``html`…` `` (la vigilan `escapar-v98` y `plantilla`).
   ✅ v9.9: `coach.js`, `trote.js`, `sesion.js`. ✅ v10.0: `ajustes.js`. ✅ v10.1: `app.js`, `comida-dia.js`, `entrenar.js`, `progreso.js`.
   ✅ v10.2: `series.js` y `comida.js`. Para lo nuevo: escribirlo directo con la plantilla y probar con `herramientas/comparar-pantallas.js`.
3. Animaciones: ajustes según lo que Martin vea en el celular real (posturas, colores, velocidad).
4. ✅ Panel 1.6: service worker "todo o nada" como Gym (`config.js` sigue yendo primero por la red).

## Pendientes de Panel ↔ Gym (ver detalle abajo)

1. ✅ Decidido (30/10, opción A): la comida se registra solo en Gym; **Gym calcula las metas** (se ajustan solas) y las manda
   al script (`saveConfig({metasGym})`, script 8.1); Panel 1.4 las lee con `comidasPanel` (`src/Panel.js` del repo del script)
   y solo las muestra. Nunca pegar código a mano en el Apps Script: clasp lo borra.
2. Pendiente de revisar con datos reales: que Panel muestre las 6 semanas y las metas de Gym (1,800–1,900 kcal hoy).
3. **Si cambia `getData` del script de Gym**, revisar `CALC.gymHoy` en `Panel/calculos.js`. Panel usa: `sugGrupo`, `todayKey`,
   `ultimoGrupo`, `ultimoGrupoFecha`, `dias`, `ultimoPeso`, `carrera`, `resumen.{semana,diasSemana,promedio7,cambioSemana,cambioCintura,cintura}`,
   `trotes.{semanas,km7}`, `cuerpo.{serie,actual,meta}`. Todos existen en 7.9 (revisado 30/10).
4. ✅ Panel 1.6: la semana de carrera, la víspera y el día de la carrera igual que Gym.
5. ✅ Panel 1.6: la fecha de la carrera sale de Gym (`config.js` solo de respaldo).
6. Si algún día cambia el id de la implementación del script de Gym, actualizar `URL_GYM` en `Panel/config.js`
   (el workflow de Gym-script actualiza siempre la misma, así que no debería pasar).
7. Seguridad (solo en Chrome, no en las APK): Gym, Panel y Finanzas comparten origen `martinrtx.github.io`, así que comparten
   localStorage (Panel puede leer `gym_key`; por eso existe "Usar la conexión de tu app") y el mismo espacio de ~5 MB.
   ✅ Panel 1.6 ya no usa `onclick` en texto y en Chrome tiene CSP estricta.
8. La URL `/exec` de Gym ya es pública (está en `Panel/config.js`): la única protección es la clave. Usar una clave larga.
9. ✅ Script de Comidas con clasp: se publica solo desde GitHub (ver arriba).

## Lo que le toca a Martin (recomendado, no urgente)

- (Martin lo dejó así: trabaja solo.) 2FA en GitHub y proteger `main`: opcional, ver la explicación del 03/11.
- La clave larga se queda como está (decisión de Martin).
- Pesar los ingredientes del licuado (Martin lo va a hacer) y corregir en Comida › Mi licuado.
