// APK de prueba: la app va ADENTRO (no abre ninguna página) y con otro nombre e identidad, así convive con la app Gym de siempre.
// Uso: node preparar-prueba.js [carpeta]   (sin carpeta, deja la app en www/ y cambia capacitor.config.json; con carpeta solo copia la app ahí)
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), soloCopia = process.argv[2], www = soloCopia ? path.resolve(soloCopia) : path.join(__dirname, 'www');
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
const lista = fs.readdirSync(RAIZ).filter(f => /\.(html|css|js|png|webmanifest)$/.test(f)).concat(['fonts', 'datos', 'vendor']);
lista.forEach(f => fs.cpSync(path.join(RAIZ, f), path.join(www, f), { recursive: true }));
// Todo lo que la app guarda para funcionar sin señal tiene que estar
const pide = [...fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8').matchAll(/'\.\/([^']+)'/g)].map(m => m[1]), faltan = pide.filter(f => !fs.existsSync(path.join(www, f)));
if (!pide.length || faltan.length) { console.error('Faltan archivos en el APK: ' + faltan.join(', ')); process.exit(1); }
if (!soloCopia) {
  const C = path.join(__dirname, 'capacitor.config.json'), c = JSON.parse(fs.readFileSync(C, 'utf8'));
  delete c.server; c.appId = 'com.gimnasio.prueba'; c.appName = 'Gym Prueba';
  fs.writeFileSync(C, JSON.stringify(c, null, 2) + '\n');
}
console.log('App copiada: ' + lista.length + ' archivos y carpetas en ' + www);
