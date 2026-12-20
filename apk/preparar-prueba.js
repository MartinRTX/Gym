// APK de prueba: abre la página de esta copia (GitHub Pages de abrownr4-sys/Gimnasio, rama flujo-inicial), igual que el APK
// de Martin abre la suya: cada vez que se sube algo, la app se actualiza sola al abrirla, sin reinstalar el APK.
// Va con otro nombre e identidad (Gym Prueba, com.gimnasio.prueba), así convive con la app Gym de siempre.
// La app también va adentro (www/), pero solo se usa error.html: la página que sale si la primera vez no hay señal.
// Uso: node preparar-prueba.js [carpeta]   (sin carpeta, deja la app en www/ y cambia capacitor.config.json; con carpeta solo copia la app ahí)
const fs = require('fs'), path = require('path');
const PAGINA = 'https://abrownr4-sys.github.io/Gimnasio/';
const RAIZ = path.join(__dirname, '..'), soloCopia = process.argv[2], www = soloCopia ? path.resolve(soloCopia) : path.join(__dirname, 'www');
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
const lista = fs.readdirSync(RAIZ).filter(f => /\.(html|css|js|png|webmanifest)$/.test(f)).concat(['fonts', 'datos', 'vendor']);
lista.forEach(f => fs.cpSync(path.join(RAIZ, f), path.join(www, f), { recursive: true }));
// Todo lo que la app guarda para funcionar sin señal tiene que estar
const pide = [...fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8').matchAll(/'\.\/([^']+)'/g)].map(m => m[1]), faltan = pide.filter(f => !fs.existsSync(path.join(www, f)));
if (!pide.length || faltan.length) { console.error('Faltan archivos en el APK: ' + faltan.join(', ')); process.exit(1); }
// Sin señal la primera vez: grises y un solo azul, sin emojis (como la app)
fs.writeFileSync(path.join(www, 'error.html'), `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gym Prueba · sin señal</title></head>
<body style="margin:0;background:#0F0F11;color:#F4F4F5;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px">
<div><h2 style="margin:0 0 6px">Sin señal</h2>
<p style="color:#A1A1AA;max-width:320px">La primera vez la app necesita internet para descargarse. Después funciona sin señal.</p>
<button onclick="location.href='${PAGINA}'" style="margin-top:12px;border:0;border-radius:14px;padding:14px 22px;background:#00AFF2;color:#0F0F11;font-weight:700;font-size:16px">Reintentar</button></div>
</body></html>
`);
if (!soloCopia) {
  const C = path.join(__dirname, 'capacitor.config.json'), c = JSON.parse(fs.readFileSync(C, 'utf8'));
  c.server = { url: PAGINA, errorPath: 'error.html' }; c.appId = 'com.gimnasio.prueba'; c.appName = 'Gym Prueba';
  fs.writeFileSync(C, JSON.stringify(c, null, 2) + '\n');
}
console.log('App copiada: ' + lista.length + ' archivos y carpetas en ' + www + (soloCopia ? '' : '; abre ' + PAGINA));
