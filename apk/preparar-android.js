// Ajustes al proyecto Android que crea `npx cap add android` (el workflow lo corre en cada compilación).
// 1. minSdk 26: Health Connect no existe antes de Android 8.
// 2. Health Connect SOLO LECTURA del peso (desde diciembre 2026: pasos, sueño y trotes salen del reloj Garmin).
//    El plugin declara muchos permisos más (incluidos los de escritura); aquí se quitan del APK final con
//    tools:node="remove", también los de pasos, sueño, ejercicio y "en segundo plano" que se pedían antes.
const fs = require('fs');

const VARS = 'android/variables.gradle';
let v = fs.readFileSync(VARS, 'utf8');
v = v.replace(/minSdkVersion = \d+/, 'minSdkVersion = 26');
fs.writeFileSync(VARS, v);

const MANIFEST = 'android/app/src/main/AndroidManifest.xml';
const PLUGIN = 'node_modules/@capgo/capacitor-health/android/src/main/AndroidManifest.xml';
const SE_QUEDAN = ['READ_WEIGHT'].map(p => 'android.permission.health.' + p);
const YA_NO = ['READ_STEPS', 'READ_DISTANCE', 'READ_SLEEP', 'READ_EXERCISE', 'READ_HEALTH_DATA_IN_BACKGROUND', 'WRITE_EXERCISE', 'READ_HEALTH_DATA_HISTORY'];

let m = fs.readFileSync(MANIFEST, 'utf8');
if (!m.includes('xmlns:tools=')) m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
const delPlugin = [...fs.readFileSync(PLUGIN, 'utf8').matchAll(/android:name="(android\.permission\.health\.[A-Z0-9_]+)"/g)].map(x => x[1]);
const quitar = [...new Set(delPlugin.concat(YA_NO.map(p => 'android.permission.health.' + p)))]
  .filter(p => !SE_QUEDAN.includes(p));
const lineas = quitar.map(p => `    <uses-permission android:name="${p}" tools:node="remove" />`).join('\n');
if (!m.includes('tools:node="remove"')) m = m.replace('</manifest>', `\n    <!-- Health Connect: solo lectura del peso -->\n${lineas}\n</manifest>`);
// Los links gymmb://rutina/… abren la app: así llega una rutina que te compartieron (v13.9)
if (!m.includes('android:scheme="gymmb"')) {
  const filtro = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="gymmb" android:host="rutina" />
            </intent-filter>`;
  // Va en la pantalla principal, junto al filtro con el que la abre el ícono
  const nuevo = m.replace(/(<category android:name="android\.intent\.category\.LAUNCHER"\s*\/>\s*<\/intent-filter>)/, '$1' + filtro);
  if (nuevo === m) { console.error('No encontré la pantalla principal en el manifiesto'); process.exit(1); }
  m = nuevo;
}
fs.writeFileSync(MANIFEST, m);
console.log('minSdk 26 · permisos de Health Connect que se quitan:', quitar.length, '· se quedan:', SE_QUEDAN.join(', '));
