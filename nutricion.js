// Comida con macros: cuánto aporta cada alimento, recetas, el tupper de 3 toques, etiquetas leídas con la cámara y las metas del día.
// La proteína sigue siendo la protagonista: aquí solo se calcula; cómo se muestra lo decide app.js / comida.js.
// Lo cargan index.html (antes de app.js) y las pruebas (tests/nutricion.test.js).
const NUT = (() => {
  const r1 = x => Math.round((Number(x) || 0) * 10) / 10;
  const MAC = ['p', 'c', 'f', 'k', 'fib'];   // proteína, carbohidratos, grasa, kcal y fibra (g, salvo kcal)

  /* ----- Alimentos base: por 100 g (o 100 ml si u = 'ml'). Fuente: USDA FoodData Central, SR Legacy (dominio público), salvo
     src 'mx' = Tabla de composición de alimentos mexicanos (INCMNSZ, SiAgro de CONABIO) y src 'calc' = calculado con otros base.
     por: porciones comunes [texto, gramos o ml]. rol: lo que puede reemplazar a ese ingrediente en tus recetas ----- */
  const B = (id, n, p, c, f, k, fib, por, o) => Object.assign({ id: 'b:' + id, n: n, u: 'g', p: p, c: c, f: f, k: k, fib: fib, por: por || [], src: 'usda' }, o || {});
  const BASE = [
    // Licuado
    B('leche2', 'Leche semidescremada (2 %)', 3.3, 4.8, 2.0, 50, 0, [['1 vaso', 250], ['1 taza', 240]], { u: 'ml', rol: 'leche' }),
    B('leche-entera', 'Leche entera', 3.2, 4.8, 3.3, 61, 0, [['1 vaso', 250], ['1 taza', 240]], { u: 'ml', rol: 'leche' }),
    B('leche-light', 'Leche descremada (light)', 3.4, 5.0, 0.1, 34, 0, [['1 vaso', 250], ['1 taza', 240]], { u: 'ml', rol: 'leche' }),
    B('avena', 'Avena en hojuelas', 13.2, 67.7, 6.5, 379, 10.1, [['1/2 taza', 40], ['1 cucharada', 10]]),
    B('platano', 'Plátano', 1.1, 22.8, 0.3, 89, 2.6, [['1 mediano', 118], ['1 chico', 100]]),
    B('fresa-cong', 'Fresas congeladas', 0.4, 9.1, 0.1, 35, 2.1, [['1 taza', 150], ['1/2 taza', 75]]),
    B('whey', 'Proteína en polvo (whey, genérica)', 78.1, 6.3, 1.6, 352, 0, [['1 scoop', 30]], { rol: 'proteina' }),
    B('creatina', 'Creatina', 0, 0, 0, 0, 0, [['1 cucharadita', 5]]),
    // Beta-alanina: como la creatina, sin calorías que cuenten (las etiquetas dicen 0 kcal por porción)
    B('beta-alanina', 'Beta-alanina', 0, 0, 0, 0, 0, [['1 cucharadita', 5], ['1 scoop', 3.2]], { src: 'b' }),
    B('linaza', 'Linaza molida', 18.3, 28.9, 42.2, 534, 27.3, [['1 cucharada', 7], ['2 cucharadas', 14]]),
    // Cena y tortillas
    B('tort-maiz', 'Tortilla de maíz', 5.8, 49.5, 1.1, 224, 0.9, [['1 tortilla', 30]], { rol: 'tortilla', src: 'mx' }),
    B('tort-harina', 'Tortilla de harina', 7.2, 47.7, 9.8, 295, 4.5, [['1 tortilla', 40]], { rol: 'tortilla', src: 'mx' }),
    B('queso-oaxaca', 'Queso Oaxaca', 22.8, 9.6, 18.5, 297, 0, [['1 puño', 30], ['para 2 quesadillas', 60]], { rol: 'queso', src: 'mx' }),
    B('queso-panela', 'Queso panela', 19.8, 6.2, 19.1, 276, 0, [['1 rebanada', 40]], { rol: 'queso', src: 'mx' }),
    B('queso-chihuahua', 'Queso Chihuahua', 21.6, 5.6, 29.7, 374, 0, [['1 rebanada', 30]], { rol: 'queso' }),
    B('queso-fresco', 'Queso fresco', 18.1, 3.0, 23.8, 299, 0, [['1 rebanada', 30]], { rol: 'queso' }),
    B('queso-cotija', 'Queso cotija', 20.0, 4.0, 30.0, 366, 0, [['1 cucharada', 10]], { rol: 'queso' }),
    B('frijol-refrito', 'Frijoles refritos', 6.1, 18.3, 3.9, 128, 2.3, [['2 cucharadas', 30], ['1/2 taza', 120]], { rol: 'frijol', src: 'mx' }),
    // Como en casa: 60 g de refritos con 15 g de soya texturizada (se hidrata a ~45 g)
    B('frijol-soya', 'Frijoles con soya (refritos con soya texturizada)', 9.7, 15.1, 2.2, 117, 5.5, [['2 cucharadas', 30], ['1/2 taza', 120]], { src: 'calc' }),
    B('frijol-olla', 'Frijoles de olla (con caldo)', 5.8, 11.5, 0.3, 69, 5.5, [['1 cucharón', 120], ['1/2 taza', 86]], { rol: 'frijol', src: 'mx' }),
    B('frijol-negro', 'Frijoles negros cocidos', 8.9, 23.7, 0.5, 132, 8.7, [['1 cucharón', 120], ['1/2 taza', 86]], { rol: 'frijol' }),
    B('soya-text', 'Soya texturizada (seca)', 43.7, 34.2, 2.3, 310, 4.9, [['1 cucharada', 6], ['1/4 taza', 20]], { src: 'mx' }),
    // Tupper y del diario
    B('arroz', 'Arroz blanco cocido', 2.7, 28.2, 0.3, 130, 0.4, [['1 taza', 160], ['1/2 taza', 80]]),
    B('arroz-rojo', 'Arroz rojo guisado', 3.4, 25.6, 5.4, 176, 0, [['1 taza', 160], ['1/2 taza', 80]], { src: 'mx' }),
    B('picadillo', 'Picadillo de res (guisado)', 10.2, 8.2, 6.7, 160, 0.7, [['1 cucharón', 150], ['1 plato', 250]], { src: 'mx' }),
    B('pasta', 'Pasta o espagueti cocido', 5.8, 30.9, 0.9, 158, 1.8, [['1 taza', 140]]),
    B('sopa-fideo', 'Sopa de fideo', 1.6, 8.6, 1.6, 54, 0.5, [['1 plato', 250]], { src: 'calc', nota: '1/3 fideo cocido, caldo de jitomate y un poco de aceite' }),
    B('papa', 'Papa cocida', 1.7, 20.0, 0.1, 86, 1.8, [['1 mediana', 150]]),
    B('pollo', 'Pollo, pechuga cocida', 29.0, 0, 3.0, 151, 0, [['1 pieza', 120], ['tu palma', 100]]),
    B('pollo-muslo', 'Pollo, pierna o muslo cocido', 24.6, 0, 8.6, 176, 0, [['1 pieza', 100]]),
    B('res', 'Res guisada (pulpa o bistec)', 33.4, 0, 7.7, 212, 0, [['tu palma', 100]]),
    B('res-molida', 'Carne molida de res cocida', 27.0, 0, 17.4, 272, 0, [['1/2 taza', 80], ['tu palma', 100]]),
    B('cerdo', 'Cerdo guisado (pierna o espaldilla)', 26.8, 0, 8.9, 194, 0, [['tu palma', 100]]),
    B('huevo', 'Huevo', 12.6, 0.7, 9.5, 143, 0, [['1 huevo', 50], ['2 huevos', 100]]),
    B('huevo-revuelto', 'Huevo revuelto', 10.0, 1.6, 11.0, 149, 0, [['2 huevos', 110]]),
    B('atun', 'Atún en agua (escurrido)', 19.4, 0, 1.0, 86, 0, [['1 lata', 100]]),
    // Las marcas mexicanas varían mucho (algunas traen soya): si la lata dice otra proteína, escríbela y manda
    B('tilapia', 'Pescado (tilapia) cocido', 26.2, 0, 2.7, 128, 0, [['1 filete', 120]]),
    B('jamon', 'Jamón', 16.6, 3.6, 8.8, 164, 1.3, [['1 rebanada', 20]]),
    B('salchicha', 'Salchicha de pavo o pollo', 15.5, 2.7, 16.2, 223, 0, [['1 pieza', 45]]),
    B('chorizo', 'Chorizo', 13.6, 3.8, 25.1, 296, 0, [['2 cucharadas', 30]]),
    B('calabacita', 'Calabacitas cocidas', 0.9, 4.3, 0.3, 20, 1.4, [['1 taza', 180]]),
    B('nopales', 'Nopales cocidos', 1.4, 3.3, 0.1, 15, 2.0, [['1 taza', 150]]),
    B('zanahoria', 'Zanahoria cocida', 0.8, 8.2, 0.2, 35, 3.0, [['1/2 taza', 78]]),
    B('chayote', 'Chayote cocido', 0.6, 5.1, 0.5, 24, 2.8, [['1 taza', 160]]),
    B('jitomate', 'Jitomate', 0.9, 3.9, 0.2, 18, 1.2, [['1 mediano', 120]]),
    B('cebolla', 'Cebolla', 1.1, 9.3, 0.1, 40, 1.7, [['1/4 de cebolla', 30]]),
    B('aguacate', 'Aguacate', 2.0, 8.6, 15.4, 167, 6.8, [['1/2 aguacate', 70], ['1 rebanada', 30]]),
    B('aceite', 'Aceite vegetal', 0, 0, 100, 884, 0, [['1 cucharadita', 5], ['1 cucharada', 14]]),
    B('manteca', 'Manteca', 0, 0, 100, 902, 0, [['1 cucharadita', 5]]),
    B('crema', 'Crema', 2.4, 4.6, 19.4, 198, 0, [['1 cucharada', 15]]),
    B('salsa', 'Salsa roja o verde', 1.5, 6.6, 0.2, 29, 1.9, [['2 cucharadas', 30]]),
    B('yogurt-griego', 'Yogurt griego natural', 10.2, 3.6, 0.4, 59, 0, [['1 vaso', 170]]),
    B('requeson', 'Requesón o cottage', 10.5, 4.8, 2.3, 81, 0, [['1/2 taza', 113]]),
    B('pan-blanco', 'Pan de caja', 8.9, 49.4, 3.3, 266, 2.7, [['1 rebanada', 25]]),
    B('bolillo', 'Pan bolillo o telera (birote)', 9.8, 50.1, 3.9, 279, 1.8, [['1 pieza', 60]]),
    B('mantequilla', 'Mantequilla', 0.9, 0.1, 81.1, 717, 0, [['1 cucharadita', 5], ['1 cucharada', 14]]),
    B('pan-dulce', 'Pan dulce', 6.2, 50.9, 16.4, 372, 2.4, [['1 pieza', 70]]),
    B('manzana', 'Manzana', 0.3, 13.8, 0.2, 52, 2.4, [['1 mediana', 180]]),
    B('naranja', 'Naranja', 0.9, 11.8, 0.1, 47, 2.4, [['1 mediana', 130]]),
    B('papaya', 'Papaya', 0.5, 10.8, 0.3, 43, 1.7, [['1 taza', 145]]),
    B('mango', 'Mango', 0.8, 15.0, 0.4, 60, 1.6, [['1 mediano', 200]]),
    B('crema-cacahuate', 'Crema de cacahuate', 22.2, 22.3, 51.4, 598, 5.0, [['1 cucharada', 16]]),
    B('almendras', 'Almendras', 21.2, 21.6, 49.9, 579, 12.5, [['1 puño', 28]]),
    B('cacahuates', 'Cacahuates tostados', 24.4, 21.3, 49.7, 587, 8.4, [['1 puño', 28]]),
    B('miel', 'Miel', 0.3, 82.4, 0, 304, 0.2, [['1 cucharada', 21]]),
    B('azucar', 'Azúcar', 0, 100, 0, 387, 0, [['1 cucharadita', 4]]),
    B('refresco', 'Refresco de cola', 0, 10.4, 0, 42, 0, [['1 lata', 355], ['600 ml', 600]], { u: 'ml' }),
    B('lentejas', 'Lentejas cocidas', 9.0, 20.1, 0.4, 116, 7.9, [['1 cucharón', 120]]),
    B('garbanzo', 'Garbanzos cocidos', 8.9, 27.4, 2.6, 164, 7.6, [['1/2 taza', 82]]),
    B('soya-cocida', 'Soya en grano cocida (frijol de soya)', 18.2, 8.4, 9.0, 172, 6.0, [['1/2 taza', 86]]),
    B('tofu', 'Tofu firme', 9.0, 2.9, 4.2, 78, 0.9, [['1 porción', 100]]),
    B('elote', 'Elote cocido', 3.4, 21.0, 1.5, 96, 2.4, [['1 elote', 100]]),
    B('tamal', 'Tamal', 9.0, 18.0, 12.0, 216, 2.2, [['1 tamal', 150]]),
    B('taco', 'Taco de carne (tortilla suave)', 9.3, 20.2, 9.8, 206, 2.9, [['1 taco', 100]]),
    B('burrito', 'Burrito de carne y frijol', 11.5, 19.5, 7.5, 191, 3.0, [['1 burrito', 200]]),
    B('enchilada', 'Enchilada de queso', 11.2, 15.5, 18.5, 273, 1.9, [['1 enchilada', 100]]),
    B('hamburguesa', 'Hamburguesa sencilla', 15.7, 22.1, 11.6, 256, 1.1, [['1 hamburguesa', 220]]),
    B('pizza', 'Pizza de queso', 10.4, 29.0, 12.3, 268, 2.2, [['1 rebanada', 107]]),
    // Platillos que más se buscan y no estaban: estimados con los ingredientes base (tortilla, carne, queso…)
    B('chilaquiles', 'Chilaquiles (rojos o verdes, con queso y crema)', 5.5, 18.0, 9.0, 175, 2.2, [['1 plato', 300], ['1/2 plato', 150]], { src: 'calc' }),
    B('carne-asada', 'Carne asada (res, ya cocida)', 27.0, 0, 10.0, 198, 0, [['1 porción', 120], ['La de 1 taco', 40]], { src: 'calc' }),
    B('taco-asada', 'Taco de carne asada (tortilla de maíz)', 15.0, 17.5, 6.0, 185, 2.0, [['1 taco', 80], ['3 tacos', 240]], { src: 'calc' }),
    B('dogo', 'Dogo sonorense (salchicha con tocino)', 9.0, 18.0, 13.0, 225, 1.0, [['1 dogo', 200]], { src: 'calc' }),
    B('pollo-asado', 'Pollo asado (con piel)', 27.0, 0, 13.5, 230, 0, [['1/4 de pollo sin hueso', 200], ['1 pierna con muslo', 150]], { src: 'calc' }),
    B('quesadilla', 'Quesadilla de harina con queso', 13.9, 31.4, 14.6, 313, 1.2, [['1 quesadilla', 70], ['2 quesadillas', 140]], { src: 'calc' }),
    B('cereal', 'Cereal de caja (Cheerios, Corn Flakes…)', 8.0, 80.0, 3.5, 380, 7.0, [['1 taza', 30], ['1 plato hondo', 45]], { src: 'calc' }),
    // Botanas: se pueden contar por pieza ("6 doritos" = 6 × 2.5 g)
    B('doritos', 'Doritos Nacho (totopos de maíz)', 7.1, 64.0, 28.6, 540, 3.6, [['1 pieza', 2.5], ['Bolsa chica', 45], ['Bolsa mediana', 62]], { src: 'calc' }),
    B('sabritas', 'Sabritas (papas fritas de bolsa)', 6.5, 53.0, 35.0, 553, 4.4, [['1 papita', 1.8], ['Bolsa chica', 45], ['Bolsa mediana', 60]], { src: 'calc' })
  ];
  /* ----- Lo que se come de verdad (v13.0): platillos, antojitos, postres, bebidas y botanas con su porción de siempre -----
     El catálogo de INCMNSZ/USDA casi solo trae ingredientes. Son valores aproximados de una receta común, por 100 g (o ml):
     id; nombre; proteína; carbos; grasa; fibra; porciones; otras palabras con que se busca; kcal (si no salen de 4-4-9: alcohol); ml ----- */
  const PLATILLOS = `
ceviche;Ceviche de pescado;11;5;1.5;1;1 taza=200,1 tostada=120;
ceviche-camaron;Ceviche de camarón;10;5;1;1;1 taza=200;
tostada-ceviche;Tostada de ceviche;9.5;12;4;1.5;1 tostada=140;tostadas mariscos
aguachile;Aguachile de camarón;12;4;1;0.8;1 plato=250;
coctel-camaron;Coctel de camarón;7;9;0.6;1;1 vaso=300;coctel mariscos
sushi;Sushi empanizado (con queso crema);6.5;27;8;1;1 rollo=250,1 pieza=28;rollo maki
sushi-natural;Sushi natural (sin freír);6;28;3;1;1 rollo=220,1 pieza=25;rollo maki california
guacamole;Guacamole;2;8.5;13;6;2 cucharadas=30,1/2 taza=115;
alitas;Alitas de pollo (con salsa);19;4;17;0.3;1 alita=30,Orden de 10=300;wings bbq bufalo
boneless;Boneless (pollo empanizado con salsa);16;18;12;1;1 pieza=25,1 orden=250;wings bbq bufalo
nuggets;Nuggets de pollo;15;15;18;1;1 nugget=17,6 nuggets=102;
pollo-frito;Pollo frito empanizado (tipo KFC);20;9;17;0.5;1 pieza=120;kentucky crujiente
maruchan;Maruchan (sopa instantánea de vaso);10.9;59;18.8;3;1 vaso=64;nissin cup noodles ramen instantaneas
ramen;Ramen (tazón con carne y huevo);6;11;3.5;0.7;1 tazón=550;
birria;Birria de res (sin el caldo);20;2;10;0.5;1 porción=150;
taco-birria;Taco de birria;13;16;10;2;1 taco=90;
quesabirria;Quesabirria;15;16;15;1.8;1 pieza=120;
barbacoa;Barbacoa de res o borrego;23;1;14;0;1 porción=120;
taco-barbacoa;Taco de barbacoa;14;16;9;2;1 taco=90;cabeza
carnitas;Carnitas de cerdo;25;0;20;0;1 porción=120;puerco
taco-carnitas;Taco de carnitas;13.5;16;11;2;1 taco=85;
taco-pastor;Taco al pastor;12;18;8.5;2;1 taco=75;trompo adobada
taco-pescado;Taco de pescado (empanizado, estilo Baja);8.5;19;11;1.8;1 taco=120;
taco-camaron;Taco de camarón (empanizado);8.5;19;10;1.8;1 taco=120;
taco-chorizo;Taco de chorizo;11.5;17;15;2;1 taco=80;longaniza
taco-canasta;Taco de canasta;6;22;11;2;1 taco=60;sudados
taco-dorado;Tacos dorados o flautas (con crema y queso);9;20;14;2.3;1 pieza=60,Orden de 4=240;flauta taquitos
gringa;Gringa (pastor con queso);14;20;13;1.5;1 gringa=150;
burrito-machaca;Burrito de machaca;13;27;11;1.8;1 burrito=130;burro
burrito-asada;Burrito de carne asada;14;24;10;1.8;1 burrito=200;burro
burrito-frijol;Burrito de frijol con queso;8.5;30;10;3.5;1 burrito=130;burro
percheron;Percherón (burro grande de carne asada);13;22;12;2;1 pieza=400;burro sonorense
machaca-huevo;Machaca con huevo;17.5;3;13;0.6;1 plato=180;
machaca;Machaca guisada;28;3;10;0.6;1 porción=80;carne seca
huevo-jamon;Huevos con jamón;12.5;2;12;0;2 huevos=140,1 huevo=70;
huevo-chorizo;Huevos con chorizo;13;2.5;18;0.3;1 plato=140;
huevo-estrellado;Huevo estrellado;13.6;0.8;14.8;0;1 huevo=46,2 huevos=92;frito
huevo-mexicana;Huevos a la mexicana;10.5;3;10.5;0.6;1 plato=150;
huevos-rancheros;Huevos rancheros;8;12;10;2;1 plato=300;divorciados
claras;Claras de huevo;10.9;0.7;0.2;0;1 clara=33;
omelette;Omelette con queso;13;2;15;0.2;1 omelette=160;omelet
mollete;Mollete (bolillo, frijol y queso);11;31;10;3.5;1 mollete=110;
sandwich-jamon;Sándwich de jamón y queso;12.5;26;11;1.6;1 sándwich=150;sanwich sandwich
sandwich-atun;Sándwich de atún;12.5;24;8;1.6;1 sándwich=160;sanwich
sandwich-pollo;Sándwich de pollo;14;23;8;1.6;1 sándwich=170;sanwich
sandwich-club;Club sándwich;12;19;12;1.4;1 sándwich=300;
torta;Torta (carne, queso y aguacate);11.5;22;11;2;1 torta=280;lonche
torta-ahogada;Torta ahogada;11;25;9;2;1 torta=350;
quesadilla-maiz;Quesadilla de maíz con queso;12;28;11.5;3;1 quesadilla=60;
gordita;Gordita rellena (con guisado);8;25;11;3;1 gordita=130;
sope;Sope con carne;9;22;10;2.8;1 sope=120;
huarache;Huarache con carne;8.5;22;9;3;1 huarache=300;
tlayuda;Tlayuda;9;27;11;4;1 tlayuda=400;
tostada-pollo;Tostada de pollo o tinga (con crema y queso);9.5;16;10;2.5;1 tostada=130;
tostada-sola;Tostada de maíz (sola);7.5;67;19;6;1 tostada=13;
totopos;Totopos;7;65;22;5;1 taza=30;nachos
nachos-queso;Nachos con queso;5.5;34;17;3;1 orden=200;
tinga;Tinga de pollo;14;6;6;1.2;1 taza=200;
enchiladas-pollo;Enchiladas de pollo (rojas, verdes o suizas);10;15;10;2;1 enchilada=90,Orden de 3=270;
enfrijoladas;Enfrijoladas;7;18;9;4;Orden de 3=300,1 pieza=100;
entomatadas;Entomatadas;7.5;16;9;2;Orden de 3=300,1 pieza=100;
chile-relleno;Chile relleno de queso (capeado);9;9;16;2;1 pieza=180;chiles rellenos
mole-pollo;Pollo con mole;14;8;10;1.6;1 plato=250;
pozole;Pozole (con carne);6;7.5;3.5;1.3;1 plato=500;
menudo;Menudo;6.5;4;3;0.8;1 plato=450;pancita
caldo-pollo;Caldo de pollo con verduras;5.5;5;2;0.8;1 plato=400;consome sopa
caldo-res;Caldo de res con verduras;6;4.5;3;1;1 plato=450;cocido puchero
sopa-tortilla;Sopa de tortilla;4;9;6;1.5;1 plato=300;azteca
sopa-verduras;Sopa de verduras;1.3;6;1.2;1.3;1 plato=300;
crema-sopa;Crema de elote, brócoli o champiñones (sopa);2;8;5;0.8;1 plato=250;
frijol-charro;Frijoles charros;7.5;13;6;4.5;1 plato=250;puercos
carne-jugo;Carne en su jugo;9;5;4;1.7;1 plato=400;
milanesa-res;Milanesa de res;22;12;15;0.8;1 pieza=130;empanizada
milanesa-pollo;Milanesa de pollo;23;12;11;0.8;1 pieza=130;pechuga empanizada
pescado-emp;Pescado empanizado;16;15;12;0.8;1 filete=130;
camaron-emp;Camarones empanizados;17;15;13;0.8;1 pieza=18,1 orden=200;
camaron;Camarones cocidos;22;1;1.2;0;1 taza=145,1 pieza=12;
camaron-ajo;Camarones al mojo de ajo o a la diabla;19;2.5;9;0.3;1 orden=200;
salmon;Salmón a la plancha;23;0;13;0;1 filete=150;
ensalada-atun;Ensalada de atún (con mayonesa);12.5;5;9;0.8;1 taza=200;atun preparado
tortita-atun;Tortitas de atún;14;11;9;0.8;1 tortita=60;croquetas
costillas;Costillas de cerdo BBQ;21;9;20;0.3;1 costilla=45,1 orden=250;ribs puerco
arrachera;Arrachera;25;1;14;0;1 porción=180;
fajitas;Fajitas de pollo o res (con pimiento);15;5;6;1.2;1 plato=250;
alambre;Alambre (carne, tocino y queso);15;4;12;0.8;1 plato=250;
discada;Discada;17;3;13;0.6;1 porción=200;
chile-colorado;Carne con chile (colorado o verde);16;4;9;1;1 porción=200;
albondigas;Albóndigas en salsa;12;7;8;1;1 albóndiga=50,1 plato=250;
chuleta;Chuleta de cerdo;25;0;13;0;1 pieza=120;puerco ahumada
tocino;Tocino frito;37;1.4;42;0;1 tira=8;
chicharron;Chicharrón;61;0;31;0;1 puño=20;
chicharron-salsa;Chicharrón en salsa;15;3;18;0.8;1 taza=200;
chorizo-papa;Papas con chorizo;7.5;13;13;1.3;1 taza=200;
rajas;Rajas con crema;4;7;11;1.5;1/2 taza=120;
calabacita-queso;Calabacitas con queso;4.5;5;6;1.3;1 taza=200;
ensalada-cesar;Ensalada César (con pollo);10.5;6;10;1.4;1 plato=300;caesar
ensalada-verde;Ensalada verde (sin aderezo);1.2;4;0.2;1.6;1 plato=200;lechuga jitomate pepino
ensalada-pollo;Ensalada con pollo;11;5;5;1.6;1 plato=350;
ensalada-coditos;Ensalada de coditos;5;19;10;1;1/2 taza=120;macarron fria
papas-francesa;Papas a la francesa;3.4;41;15;3.8;Orden chica=75,Orden mediana=115,Orden grande=155;fritas french fries
pure;Puré de papa;2;16;4.5;1.5;1/2 taza=110,1 taza=220;
espagueti-bolonesa;Espagueti a la boloñesa;7;17;5;1.6;1 plato=300;spaghetti pasta carne
espagueti-crema;Espagueti o pasta con crema;5;20;8;1;1 plato=250;spaghetti alfredo
lasana;Lasaña de carne;8.5;13;8;1.2;1 rebanada=250;lasagna
macarrones;Macarrones con queso;7;20;8.5;1;1 plato=200;mac cheese
pizza-pepperoni;Pizza de pepperoni;11.5;28;13.5;1.9;1 rebanada=110,Pizza completa (8)=880;peperoni
pizza-hawaiana;Pizza hawaiana;10.5;29;10.5;1.9;1 rebanada=115,Pizza completa (8)=920;
hotdog;Hot dog;9.5;20;14.5;1;1 hot dog=120;jocho hotdog perro caliente
hamburguesa-queso;Hamburguesa con queso;14.5;19;14;1;1 hamburguesa=230;
hamburguesa-doble;Hamburguesa doble con tocino;16;14;18;0.9;1 hamburguesa=300;
hamburguesa-pollo;Hamburguesa de pollo;13.5;22;12.5;1.1;1 hamburguesa=210;
arroz-frito;Arroz frito (comida china);5.5;28;6.5;1;1 taza=170;yakimeshi
pollo-naranja;Pollo agridulce o a la naranja (comida china);12;24;11;0.8;1 porción=170;
chowmein;Chow mein (comida china);5;17;7;1.5;1 porción=200;fideos tallarines
arroz-pollo;Arroz con pollo;10;18;4.5;0.7;1 plato=300;
paella;Paella;8.5;18;5;0.8;1 plato=300;
avena-leche;Avena cocida con leche;4.2;14.5;2.8;1.6;1 plato=250;
cereal-leche;Cereal con leche;4.2;19;2.6;1.2;1 plato=300;
licuado-platano;Licuado de plátano con leche;2.7;11;1.9;0.6;1 vaso=300;malteada;;ml
licuado-fresa;Licuado de fresa con leche;2.6;10;1.8;0.5;1 vaso=300;malteada;;ml
licuado-proteina;Licuado de proteína con leche;9.5;5.5;2.3;0;1 vaso=350;batido shake;;ml
choco-leche;Leche con chocolate;3.2;11;2.5;0.3;1 vaso=250;chocomilk chocolatada;;ml
hotcakes;Hot cakes;6.4;28;9.7;1;1 hot cake=55,3 hot cakes=165;hotcake hotcakes pancakes panqueques
waffle;Waffle;7.9;33;14;1.5;1 waffle=75;wafle
pan-frances;Pan francés;7.7;25;10.8;1;1 rebanada=65;
pan-integral;Pan integral;12.5;43;3.5;6;1 rebanada=28;
pan-tostado;Pan tostado;11;72;5;3.5;1 rebanada=15;
cafe;Café negro (sin azúcar);0.1;0;0;0;1 taza=240;americano;1;ml
cafe-leche;Café con leche;1.7;3.5;1.7;0;1 taza=240;;;ml
latte;Latte o capuchino;2.6;4;2.5;0;1 vaso=350;cappuccino starbucks cafe;;ml
frappe;Frappé (con crema batida);2;18;5;0.3;1 vaso=470;frapuccino starbucks cafe;;ml
te;Té sin azúcar;0;0;0;0;1 taza=240;;;ml
agua;Agua natural o mineral;0;0;0;0;1 vaso=250;;;ml
horchata;Agua de horchata;0.5;12.5;0.8;0.1;1 vaso=300;;;ml
agua-fresca;Agua fresca (jamaica, limón, fruta, con azúcar);0.1;9;0;0.1;1 vaso=300;limonada tamarindo;;ml
refresco-zero;Refresco sin azúcar (light o zero);0;0;0;0;1 lata=355,600 ml=600;coca cola pepsi;;ml
jugo-naranja;Jugo de naranja;0.7;10.4;0.2;0.2;1 vaso=250;;;ml
jugo-verde;Jugo verde;0.6;8;0.1;0.8;1 vaso=300;;;ml
suero;Bebida deportiva o suero;0;5.5;0;0;1 botella=600;electrolit gatorade powerade;;ml
energetica;Bebida energética;0.3;11;0;0;1 lata=250,1 lata grande=473;monster redbull vive;;ml
cerveza;Cerveza;0.5;3.6;0;0;1 lata=355,1 caguama=940;chela tecate corona modelo;43;ml
cerveza-light;Cerveza light;0.2;1.6;0;0;1 lata=355;chela ultra;29;ml
michelada;Michelada o clamato con cerveza;0.6;5;0.1;0.2;1 vaso=500;;45;ml
vino;Vino tinto o blanco;0.1;2.6;0;0;1 copa=150;;85;ml
tequila;Tequila, ron, vodka o whisky;0;0;0;0;1 caballito=45;mezcal;231;ml
yogurt-fruta;Yogurt de fruta (bebible o de vaso);2.8;13;1.5;0.2;1 vaso=125,1 botella=220;yoplait danone lala
gelatina;Gelatina;1.2;14;0;0;1 vaso=125;
flan;Flan;5;25;6;0;1 rebanada=100;
arroz-leche;Arroz con leche;3.2;21;3;0.2;1 vaso=200;
pastel-choco;Pastel de chocolate;4.5;51;16;2;1 rebanada=95;
pastel-tres;Pastel de tres leches;5.5;33;11;0.4;1 rebanada=120;
cheesecake;Pay de queso;5.5;26;22.5;0.4;1 rebanada=120;cheesecake pastel
concha;Concha (pan dulce);8;55;15;2;1 pieza=75;
dona;Dona;5;49;22;1.6;1 pieza=60;donut
cuerno;Cuernito (croissant);8.2;46;21;2.6;1 pieza=57;
churro;Churro;4.5;50;22;1.5;1 churro=40;
coyota;Coyota;5;68;16;2;1 coyota=80;
tamal-dulce;Tamal dulce;4.5;38;11;1.5;1 tamal=130;
atole;Atole o champurrado;2.3;15;1.8;0.3;1 vaso=250;;;ml
galleta-maria;Galletas Marías;7;76;10;2;1 galleta=6,5 galletas=30;
galleta-chispas;Galletas con chispas de chocolate;5.5;65;23;2.4;1 galleta=12;chokis
galleta-oreo;Galletas Oreo;4.5;70;20;3;1 galleta=11.3;
galleta-salada;Galletas saladas;9.5;71;11;2.8;1 galleta=3.2;saladitas crackers habaneras
gansito;Gansito;4;57;17;1;1 pieza=50;marinela
pinguinos;Pingüinos;4;56;16;1.5;1 pieza=40,1 paquete=80;marinela
takis;Takis;7;61;29;3.6;1 pieza=3,1 bolsa=62;fuego barcel
cheetos;Cheetos;6;56;34;1.5;1 bolsa=45;
palomitas;Palomitas de mantequilla;8.5;55;28;10;1 taza=11,1 bolsa=85;
cacahuate-japones;Cacahuates japoneses;15;45;26;4;1 puño=30;
esquites;Esquites (con mayonesa y queso);4.5;19;11;2.2;1 vaso=250;elote en vaso
elote-prep;Elote preparado (con mayonesa y queso);5;20;12;2.3;1 elote=180;
mazapan;Mazapán de cacahuate;13;58;24;3;1 pieza=28;de la rosa
chocolate-leche;Chocolate con leche (barra);7.5;59;30;3;1 barra=20,1 barra grande=43;carlos hersheys snickers
paleta-agua;Paleta de hielo;0.2;19;0;0;1 paleta=90;
helado;Helado o nieve de crema;3.5;24;11;0.7;1 bola=65;
barra-proteina;Barra de proteína;33;38;12;8;1 barra=60;
barra-granola;Barra de granola;7;66;16;5;1 barra=24;nature valley cereal
granola;Granola;10;64;17;8;1/2 taza=50;
fresas;Fresas;0.7;7.7;0.3;2;1 taza=150,1 fresa=15;
uvas;Uvas;0.7;18;0.2;0.9;1 taza=150,1 uva=5;
sandia;Sandía;0.6;7.6;0.2;0.4;1 taza=150,1 rebanada=280;
melon;Melón;0.8;8.2;0.2;0.9;1 taza=160;
pina;Piña;0.5;13;0.1;1.4;1 taza=165,1 rebanada=85;
pera;Pera;0.4;15;0.1;3.1;1 pieza=180;
durazno;Durazno;0.9;9.5;0.3;1.5;1 pieza=150;
kiwi;Kiwi;1.1;14.7;0.5;3;1 pieza=75;
mandarina;Mandarina;0.8;13.3;0.3;1.8;1 pieza=90;
guayaba;Guayaba;2.6;14.3;1;5.4;1 pieza=55;
arandanos;Moras azules (blueberries);0.7;14.5;0.3;2.4;1 taza=148;arandanos mora azul
fruta;Fruta picada;0.7;11.5;0.2;1.6;1 vaso=250;coctel de frutas bionico
brocoli;Brócoli cocido;2.4;7.2;0.4;3.3;1 taza=155;
verduras;Verduras cocidas;2;8;0.3;3;1 taza=160;vegetales mixtas al vapor
espinaca;Espinacas;2.9;3.6;0.4;2.2;1 taza=30;
pepino;Pepino;0.7;3.6;0.1;0.5;1 taza=120;
champinon;Champiñones;3.1;3.3;0.3;1;1 taza=70;hongos
ejotes;Ejotes cocidos;1.9;7.9;0.3;3.2;1 taza=125;
camote;Camote cocido;1.6;20.7;0.1;3.3;1 mediano=150;
quinoa;Quinoa cocida;4.4;21.3;1.9;2.8;1 taza=185;
nueces;Nueces;15.2;13.7;65.2;6.7;1 puño=28;nuez
pistaches;Pistaches;20.2;27.2;45.3;10.6;1 puño=28;
nuez-india;Nuez de la India;18.2;30.2;43.9;3.3;1 puño=28;
queso-crema;Queso crema;6.2;5.5;34;0;1 cucharada=15;philadelphia
queso-mozzarella;Queso mozzarella;22;2.2;22;0;1 rebanada=28;
queso-amarillo;Queso amarillo;18;8;25;0;1 rebanada=20;americano
queso-manchego;Queso manchego;24;2;30;0;1 rebanada=25;
jamon-pavo;Jamón o pechuga de pavo;14;4;3;0;1 rebanada=25;fud
mayonesa;Mayonesa;1;0.6;75;0;1 cucharada=14;
catsup;Catsup;1;27;0.1;0.3;1 cucharada=17;ketchup
aderezo;Aderezo ranch o César;1.3;6;45;0;1 cucharada=15;
mermelada;Mermelada;0.4;69;0.1;1;1 cucharada=20;
nutella;Crema de avellana (Nutella);6.3;57.5;30.9;3;1 cucharada=15;
cajeta;Cajeta;5;62;7;0;1 cucharada=20;
leche-condensada;Leche condensada (Lechera);7.9;54;8.7;0;1 cucharada=20;
sobaquera;Tortilla sobaquera (de agua);7.5;50;9;2;1 tortilla=80;
pavo;Pavo horneado;28.5;0;7.4;0;1 porción=120;navideno
pierna-adobada;Pierna de cerdo adobada;24;3;11;0.3;1 porción=120;puerco
romeritos;Romeritos con mole;6;8;7;3;1 taza=200;
bacalao;Bacalao a la vizcaína;15;5;9;1;1 porción=200;
ponche;Ponche de frutas;0.3;15;0.1;0.8;1 taza=250;navideno;;ml
rosca;Rosca de Reyes;7;54;13;1.8;1 rebanada=90;
bunuelo;Buñuelo;6;55;22;1.5;1 pieza=45;`;
  PLATILLOS.trim().split('\n').forEach(l => {
    const x = l.split(';'), n = i => Number(x[i]) || 0;
    BASE.push(B(x[0], x[1], n(2), n(3), n(4), x[8] ? Number(x[8]) : Math.round(4 * n(2) + 4 * n(3) + 9 * n(4)), n(5), x[6].split(',').map(p => { const y = p.split('='); return [y[0], Number(y[1])]; }),
      { src: 'calc', al: x[7] || '', u: x[9] || 'g', nota: 'valores aproximados: cambian con la receta' }));
  });
  // Cuando dices una palabra a secas, cuál es: "taco" no es el de birria ni "agua" la de horchata (palabras en singular, sin acentos)
  const COMUN = { taco: 'taco', 'taco asada': 'taco-asada', 'taco carne asada': 'taco-asada', 'taco carne': 'taco', pizza: 'pizza', hamburguesa: 'hamburguesa', burrito: 'burrito', burro: 'burrito', quesadilla: 'quesadilla', enchilada: 'enchilada',
    sandwich: 'sandwich-jamon', sushi: 'sushi', torta: 'torta', tostada: 'tostada-pollo', sope: 'sope', ceviche: 'ceviche', huevo: 'huevo', leche: 'leche-entera', agua: 'agua', cafe: 'cafe', 'cafe negro': 'cafe', te: 'te', cerveza: 'cerveza', vino: 'vino',
    refresco: 'refresco', coca: 'refresco', 'coca cola': 'refresco', cocacola: 'refresco', soda: 'refresco', pepsi: 'refresco', 'coca light': 'refresco-zero', 'coca zero': 'refresco-zero', 'refresco light': 'refresco-zero', 'coca cola zero': 'refresco-zero', 'coca cola light': 'refresco-zero',
    pollo: 'pollo', pechuga: 'pollo', 'pechuga pollo': 'pollo', 'pechuga plancha': 'pollo', 'pechuga pollo plancha': 'pollo', 'pechuga pollo asada': 'pollo', 'pollo plancha': 'pollo', carne: 'res', bistec: 'res', bisteck: 'res', 'carne molida': 'res-molida', pescado: 'tilapia', camaron: 'camaron', salmon: 'salmon', atun: 'atun',
    arroz: 'arroz', frijol: 'frijol-olla', tortilla: 'tort-maiz', 'tortilla maiz': 'tort-maiz', 'tortilla harina': 'tort-harina', pan: 'pan-blanco', 'pan bimbo': 'pan-blanco', galleta: 'galleta-maria', proteina: 'whey', scoop: 'whey', 'scoop proteina': 'whey', whey: 'whey', 'proteina polvo': 'whey', avena: 'avena', cereal: 'cereal', yogurt: 'yogurt-fruta', 'yogurt griego': 'yogurt-griego',
    papa: 'papa', 'papa frita': 'papas-francesa', queso: 'queso-fresco', jamon: 'jamon', salchicha: 'salchicha', tocino: 'tocino', milanesa: 'milanesa-res', mole: 'mole-pollo', pasta: 'pasta', espagueti: 'pasta', spaghetti: 'pasta', helado: 'helado', nieve: 'helado', chocolate: 'chocolate-leche', pastel: 'pastel-choco', licuado: 'licuado-platano',
    tequila: 'tequila', ron: 'tequila', vodka: 'tequila', whisky: 'tequila', gatorade: 'suero', electrolit: 'suero', monster: 'energetica', 'red bull': 'energetica', nugget: 'nuggets', maruchan: 'maruchan', flauta: 'taco-dorado', gordita: 'gordita', tamal: 'tamal', cacahuate: 'cacahuates', ensalada: 'ensalada-verde', verdura: 'verduras', sopa: 'sopa-fideo', hotdog: 'hotdog', dogo: 'dogo', capuchino: 'latte', capuccino: 'latte', latte: 'latte' };
  // Otras formas de pedir lo que ya estaba
  const TAMBIEN = { pollo: 'pechuga a la plancha pollo a la plancha asada', 'pollo-asado': 'pollo rostizado', dogo: 'jocho hot dog', res: 'bistec bisteck carne guisada', refresco: 'coca cola pepsi soda', sabritas: 'papitas ruffles papas fritas',
    whey: 'scoop de proteina isolate', huevo: 'huevo cocido duro', pasta: 'spaghetti espagueti coditos', 'taco-asada': 'taco de carne de res', tilapia: 'filete de pescado asado a la plancha', 'yogurt-griego': 'yoghurt oikos chobani', 'pan-blanco': 'pan bimbo blanco' };
  BASE.forEach(a => { const t = TAMBIEN[a.id.slice(2)]; if (t) a.al = t; });
  const BASE_POR_ID = {};
  BASE.forEach(a => { BASE_POR_ID[a.id] = a; });

  // Lo que aporta una cantidad (g o ml) de un alimento definido por 100
  function macros(al, cant) {
    const x = {}, q = Number(cant) || 0;
    MAC.forEach(k => { x[k] = al[k] === null || al[k] === undefined ? null : r1(al[k] * q / 100); });
    if (x.k === null && x.p !== null) x.k = Math.round(4 * (x.p || 0) + 4 * (x.c || 0) + 9 * (x.f || 0));
    return x;
  }
  function sumar(lista) {
    const t = { p: 0, c: 0, f: 0, k: 0, fib: 0 };
    (lista || []).forEach(m => { if (m) MAC.forEach(k => { t[k] += Number(m[k]) || 0; }); });
    MAC.forEach(k => { t[k] = k === 'k' ? Math.round(t[k]) : r1(t[k]); });
    return t;
  }

  /* ----- Recetas: ingredientes con cantidad. Un ingrediente con rol (leche, proteína…) se cambia en todas tus recetas
     cuando escaneas uno nuevo y lo eliges como "el de siempre" ----- */
  const RECETAS = [
    { id: 'licuado', n: 'Mi licuado', ico: '', m: 'd', items: [
      { ref: 'b:leche2', q: 250, rol: 'leche' }, { ref: 'b:avena', q: 40 }, { ref: 'b:platano', q: 118 }, { ref: 'b:fresa-cong', q: 100 },
      { ref: 'b:whey', q: 30, rol: 'proteina' }, { ref: 'b:creatina', q: 5 }, { ref: 'b:linaza', q: 10 }] },
    { id: 'cena-harina', n: '2 quesadillas de harina', ico: '', m: 'n', items: [
      { ref: 'b:tort-harina', q: 80 }, { ref: 'b:queso-oaxaca', q: 60 }, { ref: 'b:frijol-refrito', q: 60 }] },
    { id: 'cena-maiz', n: '2 quesadillas de maíz con soya', ico: '', m: 'n', items: [
      { ref: 'b:tort-maiz', q: 60 }, { ref: 'b:queso-oaxaca', q: 60 }, { ref: 'b:frijol-refrito', q: 60 }, { ref: 'b:soya-text', q: 15 }] }
  ];
  // Totales de una receta; resolver(ref) da el alimento (base, productos tuyos o del catálogo)
  function receta(rec, resolver) {
    const items = (rec.items || []).map(it => {
      const al = resolver(it.ref);
      return Object.assign({}, it, { al: al, m: al ? macros(al, it.q) : null });
    });
    return { items: items, tot: sumar(items.map(x => x.m)), faltan: items.filter(x => !x.al).map(x => x.ref) };
  }
  // Diferencia lado a lado (b − a) de dos totales
  function diferencia(a, b) { const d = {}; MAC.forEach(k => { d[k] = k === 'k' ? Math.round(b[k] - a[k]) : r1(b[k] - a[k]); }); return d; }
  // Cambia el ingrediente de un rol en todas las recetas (la cantidad se queda, salvo que la porción nueva sea otra cosa: scoop de 33 g en vez de 30)
  function cambiarRol(recetas, rol, ref, cantPorcion) {
    let n = 0;
    (recetas || []).forEach(r => (r.items || []).forEach(it => {
      if (it.rol !== rol) return;
      it.ref = ref; n++;
      if (rol === 'proteina' && cantPorcion) it.q = cantPorcion;   // 1 scoop de la nueva
    }));
    return n;
  }

  /* ----- El tupper de mamá en 3 toques: qué proteína, con qué viene y qué tan lleno ----- */
  const TUPPER = {
    proteinas: [['pollo', 'Pollo', '', 'b:pollo-muslo', 120], ['res', 'Res', '', 'b:res', 110], ['cerdo', 'Cerdo', '', 'b:cerdo', 110],
      ['molida', 'Picadillo', '', 'b:picadillo', 220], ['huevo', 'Huevo', '', 'b:huevo-revuelto', 110], ['atun', 'Atún', '', 'b:atun', 100],
      ['pescado', 'Pescado', '', 'b:tilapia', 120], ['sin', 'Sin carne', '', null, 0]],
    lados: [['arroz', 'Arroz', '', 'b:arroz-rojo', 150], ['frijol', 'Frijoles', '', 'b:frijol-olla', 120], ['pasta', 'Pasta o sopa', '', 'b:pasta', 140],
      ['papa', 'Papa', '', 'b:papa', 150], ['verdura', 'Verduras', '', 'b:calabacita', 120], ['nopal', 'Nopales', '', 'b:nopales', 100]],
    tamanos: [['chico', 'Chico', 0.75], ['normal', 'Normal', 1], ['grande', 'Grande', 1.3]],
    aceite: 7   // g de aceite del guisado en un tupper normal (comida casera)
  };
  // sel = { prot: 'pollo', lados: ['arroz','frijol'], tam: 'normal', tort: 2 }
  function tupper(sel) {
    const f = (TUPPER.tamanos.find(t => t[0] === sel.tam) || TUPPER.tamanos[1])[2], items = [];
    const pr = TUPPER.proteinas.find(x => x[0] === sel.prot);
    if (pr && pr[3]) items.push({ ref: pr[3], q: Math.round(Number(pr[4]) * Number(f)) });
    (sel.lados || []).forEach(l => { const x = TUPPER.lados.find(y => y[0] === l); if (x) items.push({ ref: x[3], q: Math.round(Number(x[4]) * Number(f)) }); });
    if (items.length) items.push({ ref: 'b:aceite', q: Math.round(TUPPER.aceite * Number(f)) });
    if (sel.tort > 0) items.push({ ref: 'b:tort-maiz', q: 30 * sel.tort });
    return items;
  }
  function nombreTupper(sel) {
    const pr = TUPPER.proteinas.find(x => x[0] === sel.prot), ls = (sel.lados || []).map(l => (TUPPER.lados.find(y => y[0] === l) || [l, l])[1].toLowerCase());
    const partes = [pr && pr[0] !== 'sin' ? String(pr[1]).toLowerCase() : 'sin carne'].concat(ls);
    const t = partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] : partes[0];
    return 'Tupper: ' + t + (sel.tort ? ' + ' + sel.tort + ' tortilla' + (sel.tort > 1 ? 's' : '') : '') + (sel.tam && sel.tam !== 'normal' ? ' (' + sel.tam + ')' : '');
  }
  const claveTupper = sel => [sel.prot || 'sin', (sel.lados || []).slice().sort().join('+'), sel.tam || 'normal', sel.tort || 0].join('|');

  /* ----- Etiqueta nutricional (de una foto o de Open Food Facts): todo se pasa a "por 100 g o ml" ----- */
  // e = { nombre, marca, u: 'g'|'ml', por100: {p,c,f,k,fib} | null, porcion: { texto, cant, p,c,f,k,fib } | null }
  function normalizarEtiqueta(e) {
    const avisos = [], u = e.u === 'ml' ? 'ml' : 'g', por = e.porcion && Number(e.porcion.cant) > 0 ? e.porcion : null;
    let base = e.por100 && MAC.some(k => Number(e.por100[k]) > 0) ? e.por100 : null;
    const desdePorcion = por ? (() => { const x = {}; MAC.forEach(k => { x[k] = por[k] === null || por[k] === undefined || por[k] === '' ? null : r1(Number(por[k]) * 100 / Number(por.cant)); }); return x; })() : null;
    if (!base && desdePorcion) base = desdePorcion;
    else if (base && desdePorcion) {
      // Las dos columnas deben cuadrar: si no, la de la porción suele estar bien leída y la de 100 g confundida (o al revés)
      const mal = ['p', 'k'].some(k => base[k] > 0 && desdePorcion[k] > 0 && Math.abs(base[k] - desdePorcion[k]) / base[k] > 0.15);
      if (mal) avisos.push('Los valores por 100 ' + u + ' y por porción no cuadran: revisa la porción (' + por.cant + ' ' + u + ')');
    }
    if (!base) return { error: 'No encontré los valores nutricionales en la etiqueta' };
    const al = { n: String(e.nombre || 'Producto').slice(0, 60), marca: String(e.marca || '').slice(0, 40), u: u, src: e.src || 'etiqueta' };
    MAC.forEach(k => { al[k] = base[k] === null || base[k] === undefined || base[k] === '' ? (k === 'fib' ? 0 : null) : r1(base[k]); });
    if (al.k === null) al.k = Math.round(4 * (al.p || 0) + 4 * (al.c || 0) + 9 * (al.f || 0));
    // kcal ≈ 4·P + 4·C + 9·G (la fibra cuenta menos): si no cuadra, algo se leyó mal
    const calc = 4 * (al.p || 0) + 4 * (al.c || 0) + 9 * (al.f || 0);
    if (al.k > 20 && calc > 0 && Math.abs(calc - al.k) / al.k > 0.25) avisos.push('Las calorías (' + al.k + ') no cuadran con los macros (~' + Math.round(calc) + '): revisa los números');
    if ((al.p || 0) + (al.c || 0) + (al.f || 0) > 101) avisos.push('Proteína + carbohidratos + grasa pasan de 100 por 100 ' + u + ': seguro alguno es por porción');
    al.por = por ? [[String(por.texto || '1 porción').slice(0, 30), Number(por.cant)]] : [];
    // Porción de varias piezas ("2 piezas (62 g)", "3 galletas"): también UNA pieza (como hace leerEtiqueta).
    // Sin esto "1 mantecada" contaba la porción entera (2 mantecadas: el doble de calorías)
    const pz = por ? piezasDePorcion(por.texto) : null;
    if (pz) al.por.push(['1 ' + pz.nombre, r1(Number(por.cant) / pz.n)]);
    return { al: al, avisos: avisos };
  }
  // "2 piezas (62 g)" → { n: 2, nombre: 'pieza' }; "30 g (4 galletas)" → { n: 4, nombre: 'galleta' }. Gramos, ml o 1 sola: null
  const NO_PIEZA = /^(g|gr|grs|gramos?|mg|kg|ml|mililitros?|l|lt|litros?|oz|onzas?|kcal|cal|porci[oó]n|porciones|x)$/;
  function piezasDePorcion(texto) {
    for (const m of String(texto || '').toLowerCase().matchAll(/(\d+(?:[.,]\d+)?)\s*([a-záéíóúñü]+)/g)) {
      const n = Number(m[1].replace(',', '.')), w = m[2];
      if (NO_PIEZA.test(w)) continue;
      if (!(Number.isInteger(n) && n >= 2 && n <= 50)) return null;
      return { n: n, nombre: /^(pz|pza|pzas|pzs|piezas?)$/.test(w) ? 'pieza' : raiz(w) };
    }
    return null;
  }

  /* ----- Etiqueta completa (script 8.2): la IA solo copia la tabla y lo que dijiste; aquí se hacen TODAS las cuentas.
     Regresa el alimento por 100 g/ml (con porciones: 1 porción, 1 pieza, el envase) y lo que hace falta para la cantidad. ----- */
  function leerEtiqueta(r) {
    const e = normalizarEtiqueta(r);
    if (e.error) return e;
    const al = e.al, por = r.porcion && Number(r.porcion.cant) > 0 ? r.porcion : null;
    const porcionG = por ? Number(por.cant) : null, piezas = por && Number(por.piezas) > 0 ? Number(por.piezas) : null;
    const pieza = porcionG && piezas ? r1(porcionG / piezas) : null;
    // El envase: contenido neto → porciones por envase × porción → la columna "por envase" (su cantidad o, si no, por sus kcal)
    let envase = null, envaseDe = null;
    const env = r.envase || null;
    if (Number(r.contenido_neto) > 0) { envase = Number(r.contenido_neto); envaseDe = 'neto'; }
    else if (Number(r.porciones_envase) > 0 && porcionG) { envase = r1(Number(r.porciones_envase) * porcionG); envaseDe = 'porciones'; }
    else if (env && Number(env.cant) > 0) { envase = Number(env.cant); envaseDe = 'columna'; }
    else if (env && Number(env.k) > 0 && al.k > 0) { envase = Math.round(Number(env.k) / al.k * 100); envaseDe = 'kcal'; }
    const u = al.u;
    al.por = [];
    if (porcionG) al.por.push(['1 porción' + (por.texto && !/^1 porci/i.test(por.texto) ? ' (' + String(por.texto).slice(0, 20) + ')' : ''), porcionG]);
    // La pieza se llama como en la etiqueta ("3 galletas" → "1 galleta"), para que "4 galletas" se entienda al buscar
    const sust = por ? String(por.texto || '').replace(/^[\d.,½¼\s]+/, '').trim().split(/\s+/)[0] || '' : '';
    if (pieza) al.por.push(['1 ' + (sust && !/^porci/i.test(sust) ? raiz(sust.toLowerCase()) : 'pieza'), pieza]);
    if (envase) al.por.push(['Todo el envase', envase]);
    const declarada = r.declarada || (r.por100 && por ? 'ambas' : por ? 'porcion' : '100');
    return { al: al, avisos: e.avisos, info: { u: u, porcionG: porcionG, piezas: piezas, pieza: pieza, envase: envase, envaseDe: envaseDe, declarada: declarada,
             porcionTexto: por ? String(por.texto || '') : '' } };
  }
  // Lo que dijiste que comiste → gramos (o ml). falta: el dato que hay que pedirte (el tamaño del envase o el de una pieza)
  function gramosDeConsumo(consumo, info) {
    const c = consumo || {}, v = Number(c.valor), pg = info.porcionG;
    if (c.tipo === 'cantidad' && v > 0) return { q: r1(v), modo: 'g', valor: r1(v) };
    if (c.tipo === 'porciones' && v > 0 && pg) return { q: r1(v * pg), modo: 'porciones', valor: v };
    if (c.tipo === 'piezas' && v > 0) return info.pieza ? { q: r1(v * info.pieza), modo: 'piezas', valor: v } : { q: pg || 100, modo: 'g', valor: pg || 100, falta: 'pieza' };
    if (c.tipo === 'todo' || (c.tipo === 'fraccion' && v > 0)) {
      const f = c.tipo === 'todo' ? 1 : v;
      return info.envase ? { q: r1(f * info.envase), modo: 'envase', valor: f } : { q: null, modo: 'envase', valor: f, falta: 'envase' };
    }
    return pg ? { q: pg, modo: 'porciones', valor: 1 } : { q: 100, modo: 'g', valor: 100 };
  }
  // Gramos según cómo lo cuentas: g/ml, piezas, porciones o fracción del envase
  function gramosDe(modo, valor, info) {
    const v = Number(valor) || 0;
    if (modo === 'piezas') return info.pieza ? r1(v * info.pieza) : null;
    if (modo === 'porciones') return info.porcionG ? r1(v * info.porcionG) : null;
    if (modo === 'envase') return info.envase ? r1(v * info.envase) : null;
    return r1(v);
  }
  // ¿Es el mismo producto que ya tienes? (mismo código, o casi las mismas palabras en el nombre y la marca)
  function mismoProducto(a, b) {
    if (a.code && b.code && String(a.code) === String(b.code)) return true;
    const pal = x => new Set(sinAcentos((x.n || '') + ' ' + (x.marca || '')).split(/\s+/).filter(w => w.length > 2 && !VACIAS[w]).map(raiz));
    const pa = pal(a), pb = pal(b);
    if (!pa.size || !pb.size) return false;
    let comunes = 0; pa.forEach(w => { if (pb.has(w)) comunes++; });
    return comunes / Math.min(pa.size, pb.size) >= 0.75 && comunes >= Math.min(2, pa.size, pb.size);
  }

  /* ----- Metas del día. Proteína: la tuya (manda). Calorías: mantenimiento por peso y actividad, −15 % para bajar grasa sin perder músculo,
     y se ajustan con tu ritmo de peso real. Grasa 0.8 g/kg; fibra 14 g por cada 1000 kcal; carbohidratos, lo que queda ----- */
  function metas(o) {
    const kg = Number(o.peso) > 30 ? Number(o.peso) : 75, prot = Number(o.metaProt) || Math.round(kg * 1.8);
    const km = Number(o.kmSemana) || 0, dias = Math.min(7, Math.max(0, Number(o.diasGym) || 4));
    const mant = Math.round(kg * 28 + dias * kg * 0.6 + km * kg * 1.0 / 7);   // oficina + gym (~0.6 kcal/kg por sesión al día) + trote (~1 kcal/kg/km)
    const deficit = Math.round(mant * 0.15);
    let ajuste = 0, porque = '';
    const pct = o.ritmoPct;
    if (pct !== null && pct !== undefined) {
      if (pct < -1) { ajuste = 300; porque = 'bajas muy rápido (' + pct + ' %/sem)'; }
      else if (pct < -0.5) { ajuste = 175; porque = 'bajas un poco rápido (' + pct + ' %/sem)'; }
      else if (pct > 0.1 && !o.bajaCintura) { ajuste = -200; porque = 'estás subiendo (' + pct + ' %/sem)'; }
      else if (pct > -0.25 && !o.bajaCintura) { ajuste = -150; porque = 'vas lento (' + pct + ' %/sem)'; }
    }
    const k = Math.round((mant - deficit + ajuste) / 50) * 50;
    const f = Math.max(45, Math.round(kg * 0.8));
    const c = Math.max(100, Math.round((k - prot * 4 - f * 9) / 4 / 5) * 5);
    return { k: k, p: prot, c: c, f: f, fib: Math.round(k / 1000 * 14), mant: mant, deficit: deficit, ajuste: ajuste, porque: porque, kg: kg };
  }

  /* ----- Buscar en el catálogo: sin acentos, todas las palabras; primero lo base, luego tus productos, México y USDA.
     El USDA está en inglés: se busca también con la traducción de las palabras más comunes ----- */
  const ES_EN = { avena: 'oats', pollo: 'chicken', pechuga: 'breast', res: 'beef', carne: 'beef', cerdo: 'pork', puerco: 'pork', huevo: 'egg', leche: 'milk',
    queso: 'cheese', arroz: 'rice', frijol: 'beans', frijoles: 'beans', platano: 'banana', fresa: 'strawberries', fresas: 'strawberries', manzana: 'apple',
    naranja: 'orange', papa: 'potato', papas: 'potatoes', tortilla: 'tortilla', pan: 'bread', atun: 'tuna', pescado: 'fish', salmon: 'salmon',
    camaron: 'shrimp', yogurt: 'yogurt', mantequilla: 'butter', aceite: 'oil', azucar: 'sugar', miel: 'honey', nuez: 'walnuts', almendra: 'almonds',
    cacahuate: 'peanuts', cacahuates: 'peanuts', aguacate: 'avocado', jitomate: 'tomatoes', tomate: 'tomatoes', cebolla: 'onions', zanahoria: 'carrots',
    lechuga: 'lettuce', espinaca: 'spinach', brocoli: 'broccoli', calabaza: 'squash', elote: 'corn', maiz: 'corn', soya: 'soy', lenteja: 'lentils',
    lentejas: 'lentils', garbanzo: 'chickpeas', pavo: 'turkey', jamon: 'ham', tocino: 'bacon', salchicha: 'frankfurter', galleta: 'cookies',
    galletas: 'cookies', cereal: 'cereals', proteina: 'protein', linaza: 'flaxseed', chia: 'chia', mango: 'mangos', pina: 'pineapple', uva: 'grapes',
    sandia: 'watermelon', melon: 'melons', pera: 'pears', durazno: 'peaches', mayonesa: 'mayonnaise', crema: 'cream', helado: 'ice cream',
    chocolate: 'chocolate', refresco: 'carbonated', jugo: 'juice', cafe: 'coffee', cerveza: 'beer', vino: 'wine', pasta: 'pasta', espagueti: 'spaghetti',
    hamburguesa: 'hamburger', pizza: 'pizza', cocido: 'cooked', crudo: 'raw', frito: 'fried', asado: 'roasted', hervido: 'boiled' };
  const sinAcentos = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
  const ORDEN = { b: 0, p: 1, mx: 2, us: 3 };
  // lista: [{ id, n, en?, ... }]; regresa los mejores `max`.
  // Tolerante: no exige todas las palabras (con 2 basta una, con 3 o más puede faltar una), ignora las porciones
  // ("rebanada de pizza", "un scoop", "dos tacos"), entiende sinónimos ("coca" → refresco de cola) y corrige errores de dedo ("cherios").
  const VACIAS = { de: 1, del: 1, la: 1, el: 1, los: 1, las: 1, con: 1, en: 1, al: 1, un: 1, una: 1, unos: 1, unas: 1, mi: 1, me: 1, para: 1, y: 1, o: 1, a: 1,
    // Porciones y cantidades: dicen cuánto, no qué
    rebanada: 1, rebanadas: 1, pieza: 1, piezas: 1, pza: 1, pzas: 1, plato: 1, platos: 1, taza: 1, tazas: 1, vaso: 1, vasos: 1, cucharada: 1, cucharadas: 1,
    cucharadita: 1, cucharaditas: 1, porcion: 1, porciones: 1, orden: 1, ordenes: 1, medio: 1, media: 1, mitad: 1, grande: 1, grandes: 1, chico: 1, chica: 1,
    chicos: 1, chicas: 1, mediano: 1, mediana: 1, g: 1, gr: 1, grs: 1, gramos: 1, ml: 1, kg: 1, lata: 1, latas: 1, bolsa: 1, bolsita: 1, puno: 1, punado: 1,
    uno: 1, dos: 1, tres: 1, cuatro: 1, cinco: 1, seis: 1, siete: 1, ocho: 1, nueve: 1, diez: 1, docena: 1, comi: 1, tome: 1, desayune: 1, cene: 1, algo: 1, poco: 1,
    almorce: 1, merende: 1, hoy: 1, fue: 1, fueron: 1, tambien: 1, luego: 1, despues: 1, como: 1, kilo: 1, kilos: 1, litro: 1, litros: 1, cuarto: 1, par: 1, tazon: 1, botella: 1, botellas: 1, copa: 1, caballito: 1, bola: 1, bolas: 1, tira: 1, tiras: 1, paquete: 1, scoops: 1, que: 1, se: 1, su: 1 };
  // Cómo lo dices tú → cómo viene en el catálogo (sin acentos)
  const SINONIMOS = { betaalanina: ['beta', 'alanina'], 'beta-alanina': ['beta', 'alanina'], alanina: ['beta', 'alanina'], scoop: ['proteina'], whey: ['proteina'], coca: ['cola', 'refresco'], cocacola: ['cola', 'refresco'], pepsi: ['cola', 'refresco'],
    dogo: ['dogo', 'salchicha'], hotdog: ['dogo', 'salchicha'], papitas: ['papa'], sabritas: ['papa'], bistec: ['res', 'bistec'], bisteck: ['res', 'bistec'],
    puerco: ['cerdo', 'porcinos'], cerdo: ['porcinos'], res: ['bovinos'], tomate: ['jitomate'], yogur: ['yogurt'], yoghurt: ['yogurt'], licuado: ['licuado'], malteada: ['licuado'], burro: ['burrito'], burros: ['burrito'], birria: ['birria'], chela: ['cerveza'], espagueti: ['spaghetti'], spaguetti: ['espagueti', 'spaghetti'], sanwich: ['sandwich'], yogurth: ['yogurt'], camaron: ['camarones'], camarones: ['camaron'], palta: ['aguacate'], soda: ['refresco'], pechuga: ['pechuga'],
    bimbo: ['pan'], birote: ['bolillo', 'birote'], telera: ['bolillo', 'telera'], mazatun: ['atun'], dolores: ['atun'], tuny: ['atun'], hotcakes: ['hotcake', 'pancakes'], cheerios: ['cheerios', 'cereal'], corn: ['cereal'], flakes: ['cereal'], zucaritas: ['cereal'],
    asada: ['asada', 'asado', 'res'], tacos: ['taco'], quesadillas: ['quesadilla'], tortillas: ['tortilla'], frijol: ['frijol', 'frijoles'] };
  const raiz = w => w.length > 5 && /es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) ? w.slice(0, -1) : w;
  // Cada alimento se normaliza una sola vez; el vocabulario (para corregir errores de dedo) se arma una vez por lista
  const NORM = new WeakMap();
  const norm = a => { let x = NORM.get(a); if (!x) { x = { es: ' ' + sinAcentos(a.n) + ' ', al: a.al ? ' ' + sinAcentos(a.al) + ' ' : '', en: a.en ? ' ' + sinAcentos(a.en) + ' ' : '' }; NORM.set(a, x); } return x; };
  let VOC = null, VOC_DE = '';
  function vocabulario(lista) {
    const llave = lista.length + ':' + (lista[0] && lista[0].id) + ':' + (lista[lista.length - 1] && lista[lista.length - 1].id);
    if (VOC && VOC_DE === llave) return VOC;
    const v = new Map();
    lista.forEach(a => { const x = norm(a); (x.es + x.al + x.en).split(' ').forEach(t => { if (t.length > 3) v.set(t, (v.get(t) || 0) + 1); }); });
    VOC = v; VOC_DE = llave;
    return v;
  }
  // Distancia de edición con tope (más rápido: se corta en cuanto se pasa)
  function distancia(a, b, tope) {
    if (Math.abs(a.length - b.length) > tope) return tope + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let min = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < min) min = cur[j];
      }
      if (min > tope) return tope + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  // Como suena: "poyo" = pollo, "quesadiyas" = quesadillas, "biskocho" = bizcocho
  const suena = w => w.replace(/ll/g, 'y').replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])|z/g, 's').replace(/ch/g, '#').replace(/[cq]/g, 'k').replace(/h/g, '').replace(/v/g, 'b').replace(/g(?=[ei])/g, 'j').replace(/(.)\1+/g, '$1');
  // La palabra más parecida del catálogo cuando la tuya no aparece en ningún lado ("cherios" → "cheerios")
  function corregir(w, voc) {
    if (w.length < 4) return [];
    for (const t of voc.keys()) if (t.indexOf(w) === 0) return [];
    const tope = w.length >= 7 ? 2 : 1, cand = [], s = suena(raiz(w));
    voc.forEach((n, t) => {
      if (suena(raiz(t)) === s) return cand.push({ t: t, d: 0, n: n });
      const d = Math.min(distancia(w, t, tope), t.length > w.length ? distancia(w, t.slice(0, w.length), tope) + 0.5 : tope + 1);
      if (d <= tope) cand.push({ t: t, d: d, n: n });
    });
    // Si una suena igual, las que solo se escriben parecido no cuentan ("piza" es pizza, no piña)
    return cand.sort((x, y) => x.d - y.d || y.n - x.n).filter((x, i, l) => l[0].d > 0 || x.d === 0).slice(0, 2).map(x => x.t);
  }
  // Palabras de la búsqueda, cada una con sus formas aceptadas (y cuánto vale encontrar cada forma)
  function palabras(q, voc) {
    const vistas = {};
    return sinAcentos(q).split(/\s+/).filter(w => w.length > 1 && !VACIAS[w] && !/^\d+$/.test(w) && !vistas[w] && (vistas[w] = true)).map(w => {
      const f = [[w, 1]], mas = (t, v) => { if (t && !f.some(x => x[0] === t)) f.push([t, v]); };
      mas(raiz(w), 1);
      (SINONIMOS[w] || SINONIMOS[raiz(w)] || []).forEach(t => mas(t, 0.9));
      if (voc && !f.some(x => x[0] !== w && x[1] === 1 && voc.has(x[0]))) corregir(w, voc).forEach(t => mas(t, 0.8));
      return f;
    }).filter(f => f.length);
  }
  // Lo que el nombre dice de más sin cambiar qué es ("Birria de res", "Brócoli cocido")
  const DE_SIEMPRE = { cocido: 1, cocida: 1, natural: 1, sencilla: 1, sencillo: 1, carne: 1, res: 1, cerdo: 1, salsa: 1, casera: 1 };
  function buscar(lista, q, max) {
    const pal = palabras(q, lista.length > 200 ? vocabulario(lista) : null);
    if (!pal.length) return [];
    const n = pal.length, minimo = n <= 2 ? 1 : n - 1, out = [];
    // Con el error de dedo ya corregido ("piza" → pizza)
    const dicha = f => (f.find(x => x[1] === 0.8) || f[0])[0], frase = pal.map(dicha).join(' '), frase1 = pal.map(f => raiz(dicha(f))).join(' ');
    lista.forEach(a => {
      const x = norm(a), es = x.es, en = x.en;
      let pts = 0, hay = 0, peor = 9;
      for (const formas of pal) {
        let mejor = 0;
        for (const [w, v] of formas) {
          const t = ES_EN[w];
          // Completa (o en plural) vale más que solo empezar igual: "papa" no es "papaya" ni "agua" es "aguacate"
          const p = es.indexOf(' ' + w + ' ') > -1 ? 3 : es.indexOf(' ' + w + 's ') > -1 || es.indexOf(' ' + w + 'es ') > -1 ? 2.8 : x.al && x.al.indexOf(' ' + w + ' ') > -1 ? 2.6 : es.indexOf(' ' + w) > -1 ? 1.4 : en && (en.indexOf(' ' + w) > -1 || (t && en.indexOf(' ' + t) > -1)) ? 1 : 0;
          if (p * Number(v) > mejor) mejor = p * Number(v);
        }
        if (mejor) { hay++; pts += mejor; }
        if (mejor < peor) peor = mejor;
      }
      if (hay < minimo) return;
      pts += hay === n ? 4 : -3 * (n - hay);
      if (pal[0].some(f => f[1] === 1 && es.trim().indexOf(f[0]) === 0)) pts += 3;
      // Se llama tal cual lo escribiste (sin contar lo que va entre paréntesis)
      const solo = x.solo || (x.solo = sinAcentos(a.n.replace(/\(.*/, '')).split(/\s+/).filter(w => w && !VACIAS[w]).map(raiz).join(' '));
      const comun = a.id === 'b:' + COMUN[frase1];
      if (comun) pts += 9; else if (solo === frase || solo === frase1) pts += 3;
      pts -= (ORDEN[String(a.id).split(':')[0]] || 0) * 1.2 + Math.min(3, a.n.length / 40) + (a.seco ? 5 : 0);
      out.push({ a: a, pts: pts, todo: hay === n, peor: peor, comun: comun, solo: solo });
    });
    out.sort((x, y) => y.pts - x.pts);
    // Lo que apenas se parece solo estorba cuando ya hay algo bueno arriba
    const l = /** @type {any} */ (out.filter(x => x.pts >= out[0].pts * 0.35 || x.todo).slice(0, max || 30).map(x => x.a));
    // segura: es justo eso, no algo que se le parece (para calcular sin preguntarle a la IA)
    if (l.length) l.segura = out[0].comun || (out[0].peor >= 2.3 && out[0].solo.split(' ').every(w => DE_SIEMPRE[w] || pal.some(f => f.some(x => raiz(x[0]) === w))));
    if (l.length) l.exacta = out[0].todo;   // ¿el primero tiene todo lo que escribiste? (si no, el buscador ofrece que la IA lo calcule)
    return l;
  }
  // Cuánto dijiste que comiste: "4 rebanadas de pizza" → 4 × la rebanada del alimento (no 100 g ni la pizza entera).
  // Regresa { q, texto } o null si el texto no dice cantidad. Si dice gramos ("150 g") se usan tal cual.
  const NUMEROS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, docena: 12, media: 0.5, medio: 0.5, par: 2 };
  function cantidadDeTexto(texto, al) {
    const crudo = String(texto || '').toLowerCase(), t = sinAcentos(crudo);
    const g = /(\d+(?:[.,]\d+)?)\s*(g|gr|grs|gramos|ml)\b/.exec(crudo);
    if (g) { const v = Number(g[1].replace(',', '.')); return v > 0 && v <= 3000 ? { q: v, texto: v + ' ' + (g[2] === 'ml' ? 'ml' : 'g') } : null; }
    // "medio kilo de carnitas", "1.5 litros"
    const kl = /(\d+(?:[.,]\d+)?|medio|cuarto(?: de)?|un|dos)\s*(kg|kilos?|litros?|lts?)\b/.exec(crudo);
    if (kl) { const w = kl[1], v = /^\d/.test(w) ? Number(w.replace(',', '.')) : w === 'medio' ? 0.5 : w === 'un' ? 1 : w === 'dos' ? 2 : 0.25; if (v > 0 && v <= 3) return { q: v * 1000, texto: v * 1000 + (/^l/.test(kl[2]) ? ' ml' : ' g') }; }
    const pal = t.split(/\s+/).filter(Boolean), num = /(\d+(?:[.,]\d+)?)/.exec(crudo);
    let n = num ? Number(num[1].replace(',', '.')) : null;
    if (n === null) for (const w of pal) if (NUMEROS[w] !== undefined) { n = NUMEROS[w]; break; }
    const por = (al && al.por) || [];
    // La porción que nombraste ("rebanada", "taza", "scoop", "taco"…): se compara por raíz para que "rebanadas" sea "rebanada"
    // Si coinciden la porción ("2 piezas") y la pieza ("1 pieza"), se cuenta desde UNA pieza ("2 piezas" = 2 × 1 pieza)
    const coincide = x => sinAcentos(x[0].replace(/\(.*\)/, '')).split(/\s+/).some(pw => pw.length > 2 && !NUMEROS[pw] && !/^\d/.test(pw) && pal.some(w => w.length > 2 && raiz(w) === raiz(pw)));
    // "una orden de alitas" es la orden, no una alita
    const vaso = pal.map(raiz).find(w => /^(orden|plato|taza|vaso|rollo|bolsa|paquete|lata|botella|tazon|orden)$/.test(w));
    const nombrada = (vaso && por.find(x => sinAcentos(x[0]).split(/\s+/).map(raiz).includes(vaso))) || por.find(x => /^1 /.test(x[0]) && coincide(x)) || por.find(coincide);
    // Sin porción nombrada ("6 doritos"): la de una pieza; si no hay, la primera, pero nunca un envase (6 bolsas no)
    const envase = x => /\b(bolsa|paquete|lata|botella|caja|frasco|sobre|envase)\b/i.test(sinAcentos(x[0]));
    // Una pieza: la que se llama así o cualquier "1 algo" que no sea la porción ni el envase ("1 mantecada" de "2 mantecadas (62 g)")
    const pieza = por.find(x => /\b(pieza|papita|unidad|totopo|galleta)\b/i.test(x[0])) || por.find(x => /^1 (?!porci)/i.test(sinAcentos(x[0])) && !envase(x));
    const base = nombrada || (n !== null ? pieza || (por[0] && !envase(por[0]) ? por[0] : null) : null);
    if (!base || !(base[1] > 0)) return null;
    // "media taza" con una porción de "1/2 taza" es esa porción una vez, no la mitad
    let veces = n === null ? 1 : n;
    if (veces === 0.5 && /^1\/2\b/.test(base[0])) veces = 1;
    if (!(veces > 0 && veces <= 50)) return null;
    return { q: Math.round(veces * base[1] * 10) / 10, texto: (veces === 0.5 ? '½' : veces) + ' × ' + base[0].replace(/^1\s+/, '') };
  }
  // Tus productos (script 9.0: viven en tu hoja, ya sin el tope de 9 KB): hasta 300. Si algún día sobran, se van los más viejos
  // que NO son ingrediente de ninguna receta (antes el tope era 40 parejo y a las recetas les desaparecían ingredientes).
  const MAX_PRODUCTOS = 300, MAX_RECETAS = 40;
  function recortarProductos(cfg, max) {
    max = max || MAX_PRODUCTOS;
    const lista = (cfg.productos || []).slice();
    if (lista.length <= max) return lista;
    const enReceta = {};
    (cfg.recetas || []).forEach(r => (r.items || []).forEach(i => { enReceta[i.ref] = true; }));
    let sobran = lista.length - max;
    const out = lista.filter(p => { if (sobran > 0 && !enReceta[p.id]) { sobran--; return false; } return true; });
    return sobran > 0 ? out.slice(sobran) : out;
  }
  // ¿Dijiste cuántas piezas ("1 mantecada", "dos galletas") sin decir gramos? (para avisar si el producto no dice cuánto pesa una)
  function diceCuantas(texto) {
    const crudo = String(texto || '').toLowerCase();
    if (/\d\s*(g|gr|grs|gramos|ml)\b/.test(crudo)) return false;
    return /\d/.test(crudo) || sinAcentos(crudo).split(/\s+/).some(w => NUMEROS[w] !== undefined);
  }
  // Catálogo grande (datos/alimentos.json): filas compactas → alimentos
  // La tabla mexicana pone el grupo por delante ("Antojitos Sope Sencillo", "Trigo Pan Dulce, Concha"): fuera, solo estorba al leer y al buscar
  const nombreClaro = n => String(n).replace(/^(?:Antojitos|Guisos)\s+(?=\S)/, '').replace(/^Trigo,?\s+(?=(?:Pan|Galletas?|Tortilla|Pastel|Pastelito|Pasta)\b)/, '').replace(/^Ma[ií]z\s+(?=(?:Tamal|Pozole)\b)/, '').replace(/^Ma[ií]z,?\s+(Tortilla|Tostada)\b/, '$1 De Maíz');
  function desempacar(json) {
    return (json.a || []).map(r => marcarSeco({ id: r[0], n: nombreClaro(r[1]), en: r[2] || '', g: r[3] || '', p: r[4], c: r[5], f: r[6], k: r[7], fib: r[8], u: r[9] || 'g',
                                      por: r[10] || [], src: String(r[0]).split(':')[0], crudo: !!r[11] }));
  }
  // Fichas que por sus números son secas o en polvo aunque el nombre no lo diga ("Leche De Vaca, Entera" con 29 g de proteína,
  // "Soja Frijol, Proteína" = proteína de soya seca): se marcan y bajan en la búsqueda. Solo alimentos que normalmente van húmedos.
  const HUMEDOS = /\b(leche|frijol|soya|soja|huevo|yogu?rt|carne|pollo|res|pescado|atun|queso fresco|panela|requeson)\b/;
  function marcarSeco(a) {
    const n = sinAcentos(a.n);
    if (/polvo|seco|seca|deshidrat|concentrad|aislad|harina|evaporad|condensad|dulce|cajeta|chocolate|galleta|pastel|helado|cereal|barra|botana|\bpan\b|nuez|cacahuate|frit|chicharron|tostad|totopo|crema de|cand|snack|coat|cover|granola/.test(n)) return a;
    if (HUMEDOS.test(n) && ((Number(a.p) || 0) + (Number(a.c) || 0) + (Number(a.f) || 0) > 75 || (/proteina/.test(n) && a.p > 35))) a.seco = true;
    return a;
  }
  // Mantenimiento con tus datos reales: lo que comiste en promedio menos lo que cambió tu peso (7,700 kcal ≈ 1 kg).
  // Con menos de 5 días completos registrados no es confiable. Si registras de menos, este número sale bajo.
  function mantenimientoReal(kcalProm, cambioKgSemana, dias) {
    if (!(kcalProm > 0) || cambioKgSemana === null || cambioKgSemana === undefined || isNaN(Number(cambioKgSemana))) return null;
    const mant = Math.round((kcalProm - Number(cambioKgSemana) * 7700 / 7) / 10) * 10;
    return { mant: mant, confiable: (Number(dias) || 0) >= 5, kcal: Math.round(kcalProm), cambio: Number(cambioKgSemana) };
  }
  // Lo que contestó la IA, en otra cantidad: todo sube o baja parejo (gramos, piezas, macros e ingredientes)
  function escalarItem(x, f) {
    if (!(f > 0) || !isFinite(f)) return x;
    const e = v => v === null || v === undefined ? v : r1(v * f);
    x.g = Number.isInteger(x.g || 0) ? Math.round((x.g || 0) * f) : r1(x.g * f); ['c', 'f', 'fib'].forEach(m => { x[m] = e(x[m]); }); if (x.k !== null && x.k !== undefined) x.k = Math.round(x.k * f);
    if (x.gramos) x.gramos = r1(x.gramos * f);
    if (x.piezas) x.piezas = Math.round(x.piezas * f * 100) / 100;
    (x.ingredientes || []).forEach(i => { i.gramos = r1(i.gramos * f); i.g = r1(i.g * f); ['c', 'f', 'fib'].forEach(m => { i[m] = e(i[m]); }); if (i.k !== null && i.k !== undefined) i.k = Math.round(i.k * f); });
    return x;
  }
  // Un platillo con ingredientes: sus totales son la suma (al cambiar uno, cambia el plato)
  function sumarIngredientes(x) {
    const l = x.ingredientes || [];
    if (!l.length) return x;
    const s = k => l.reduce((a, i) => a + (Number(i[k]) || 0), 0);
    x.gramos = r1(s('gramos')); x.g = Math.round(s('g')); x.c = r1(s('c')); x.f = r1(s('f')); x.k = Math.round(s('k')); x.fib = r1(s('fib'));
    if (x.piezas && x.g_pieza) x.g_pieza = r1(x.gramos / x.piezas);
    return x;
  }
  // Un ingrediente en otra cantidad (sus macros en proporción)
  function cantidadIngrediente(i, gramos) { const f = i.gramos > 0 ? gramos / i.gramos : 0; if (f > 0) { const g = i.gramos; escalarItem(Object.assign(i, { gramos: g }), f); } return i; }
  // Una sola cosa con muchas calorías (una pizza entera, 660 g): puede estar bien, pero conviene revisarla
  const esGrande = m => (Number(m.k) || 0) > 900;
  // ¿Los números tienen sentido? (lo que la IA o una ficha dicen de una cantidad). Regresa avisos para corregir antes de agregar.
  // Con el nombre: si dice que es polvo o seco (la proteína del licuado, un scoop), mucha proteína por gramo es lo normal
  const ES_POLVO = /polvo|whey|scoop|\bseca?\b|deshidrat|concentrad|aislad/;
  function revisarMacros(m, gramos, nombre) {
    const av = [], p = Number(m.p) || 0, c = Number(m.c) || 0, f = Number(m.f) || 0, k = Number(m.k), q = Number(gramos) || 0;
    if (q > 0 && p + c + f > q * 1.03) av.push('Proteína + carbos + grasa (' + Math.round(p + c + f) + ' g) pesan más que la comida (' + Math.round(q) + ' g)');
    const calc = 4 * p + 4 * c + 9 * f;
    if (k > 30 && calc > 0 && Math.abs(calc - k) / k > 0.3) av.push('Las calorías (' + Math.round(k) + ') no cuadran con los macros (~' + Math.round(calc) + ')');
    // Más de 35 g de proteína por cada 100 g ya comidos solo pasa con polvos o algo seco (la carne cocida anda en 25–31)
    if ((q > 0 ? p > 20 && p / q > 0.35 : p > 60) && !ES_POLVO.test(sinAcentos(nombre || ''))) av.push(Math.round(p) + ' g de proteína' + (q > 0 ? ' en ' + Math.round(q) + ' g' : '') + ' es mucho: ¿es algo seco o en polvo? Revisa la cantidad');
    return av;
  }

  /* ----- Lo de antes: los botones fijos solo tenían proteína. Para los días viejos y los botones de siempre, sus macros estimados
     (mismo cálculo con los alimentos base; la proteína se queda como estaba) ----- */
  const LEGADO = {
    'Licuado': { p: 32, c: 14, f: 5.5, k: 231, fib: 0 }, 'Scoop': { p: 22, c: 2, f: 0.5, k: 100, fib: 0 },
    'Tupper carne': { p: 28, c: 45, f: 14, k: 430, fib: 6 }, 'Tupper pasta': { p: 12, c: 60, f: 10, k: 370, fib: 4 },
    'Cena huevos': { p: 30, c: 49, f: 20, k: 490, fib: 8 }, 'Cena pollo': { p: 40, c: 41, f: 22, k: 540, fib: 2 },
    'Quesadillas': { p: 16, c: 40, f: 15, k: 358, fib: 2 }, 'Huevos': { p: 12, c: 0.7, f: 9.5, k: 143, fib: 0 },
    'Atún': { p: 20, c: 0, f: 1, k: 86, fib: 0 }, 'Carne': { p: 25, c: 0, f: 6.5, k: 180, fib: 0 },
    'Leche': { p: 8, c: 12, f: 5, k: 125, fib: 0 }, 'Yogurt': { p: 15, c: 5.4, f: 0.6, k: 89, fib: 0 }, 'Calle': { p: 25, c: 60, f: 25, k: 560, fib: 4 }
  };

  return { MAC, BASE, BASE_POR_ID, RECETAS, TUPPER, LEGADO, ES_EN, r1, macros, sumar, receta, diferencia, cambiarRol, tupper, nombreTupper, claveTupper,
           normalizarEtiqueta, leerEtiqueta, revisarMacros, marcarSeco, mantenimientoReal, esGrande, escalarItem, sumarIngredientes, cantidadIngrediente, gramosDeConsumo, gramosDe, mismoProducto, metas, buscar, cantidadDeTexto, diceCuantas, piezasDePorcion, recortarProductos, MAX_PRODUCTOS, MAX_RECETAS, desempacar, sinAcentos };
})();
if (typeof module !== 'undefined') module.exports = NUT;
