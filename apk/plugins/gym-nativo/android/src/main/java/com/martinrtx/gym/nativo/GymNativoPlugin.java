package com.martinrtx.gym.nativo;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Puente entre la app y lo nativo:
 *  - guardarWidgets: la app guarda lo que muestran los widgets y se repintan al momento.
 *  - tomarCola: comidas que agregaste desde el widget de proteína (la app las suma y las sube a la hoja).
 *  - consumirAccion: si la app se abrió desde un widget o un acceso directo (gymmb://accion/…), qué sección abrir.
 *  - Accesos directos del ícono (mantener presionado): Registrar peso, Añadir comida, Empezar entrenamiento.
 *  - Health Connect (solo lectura): permisos, lectura de pasos/sueño/carreras y el estado para el diagnóstico.
 *  - prepararArchivo y guardarArchivo: guardar la copia de tus datos donde tú elijas (el WebView no descarga archivos).
 *  - configurarPasos: el aviso de las 5 pm si vas atrasado en pasos.
 *  - temporizador: el descanso entre series en la barra de notificaciones, con cuenta regresiva (Descanso.java).
 *  - compartir: el menú de compartir de Android (el WebView no lo trae). Una rutina llega como gymmb://rutina/…
 */
@CapacitorPlugin(name = "GymNativo")
public class GymNativoPlugin extends Plugin {

    private String pendiente = null;
    private static WeakReference<GymNativoPlugin> viva = new WeakReference<>(null);

    @Override
    public void load() {
        viva = new WeakReference<>(this);
        if (getActivity() != null) tomarDeIntent(getActivity().getIntent());
        ponerAccesos(getContext());
        PasosAviso.programar(getContext());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (tomarDeIntent(intent)) {
            JSObject ret = new JSObject();
            ret.put("url", pendiente);
            notifyListeners("accion", ret, true);
        }
    }

    private boolean tomarDeIntent(Intent intent) {
        if (intent == null) return false;
        // Al volver desde Recientes Android reusa el intent con el que se abrió: esa acción ya se hizo
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false;
        Uri d = intent.getData();
        if (d == null || !Widgets.ESQUEMA.equals(d.getScheme())) return false;
        pendiente = d.toString();
        return true;
    }

    @PluginMethod
    public void consumirAccion(PluginCall call) {
        JSObject ret = new JSObject();
        if (pendiente != null) ret.put("url", pendiente);
        pendiente = null;
        call.resolve(ret);
    }

    /** El descanso en la barra de notificaciones. fin: a qué hora termina (ms). ok = false: las notificaciones están apagadas. */
    @PluginMethod
    public void temporizador(PluginCall call) {
        // La hora en ms no cabe en un entero: puede llegar como Long o como Double
        long fin = call.getData().optLong("fin", 0);
        if (fin <= 0) {
            call.reject("Falta la hora de fin");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("ok", Descanso.iniciar(getContext(), fin, call.getString("texto", ""), call.getString("alFinal", ""),
            Boolean.TRUE.equals(call.getBoolean("avisar", true))));
        call.resolve(ret);
    }

    @PluginMethod
    public void quitarTemporizador(PluginCall call) {
        Descanso.quitar(getContext(), false);
        call.resolve();
    }

    /** Por si le picaste a +30 s u Omitir en la notificación mientras la app no estaba a la vista. */
    @PluginMethod
    public void estadoTemporizador(PluginCall call) {
        call.resolve(Descanso.estado(getContext()));
    }

    static void avisarTemporizador(Context c) {
        GymNativoPlugin p = viva.get();
        if (p != null) p.notifyListeners("temporizador", Descanso.estado(c));
    }

    /** El menú de compartir de Android: WhatsApp, Quick Share o, entre Pixel, juntar los teléfonos. */
    @PluginMethod
    public void compartir(PluginCall call) {
        String texto = call.getString("texto");
        if (texto == null || texto.isEmpty()) {
            call.reject("Falta qué compartir");
            return;
        }
        String titulo = call.getString("titulo", "");
        Intent i = new Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_TEXT, texto)
            .putExtra(Intent.EXTRA_SUBJECT, titulo)
            .putExtra(Intent.EXTRA_TITLE, titulo);
        try {
            getActivity().startActivity(Intent.createChooser(i, titulo));
        } catch (Exception e) {
            call.reject("No se pudo abrir el menú de compartir");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void guardarWidgets(PluginCall call) {
        JSObject datos = call.getObject("datos");
        if (datos == null) {
            call.reject("Faltan los datos");
            return;
        }
        Widgets.guardarDatos(getContext(), datos.toString());
        Widgets.actualizarTodos(getContext());
        call.resolve();
    }

    /** Las comidas que agregaste desde el widget. No se borran aquí: la app llama confirmarCola cuando ya las guardó. */
    @PluginMethod
    public void tomarCola(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            ret.put("items", new JSArray(Widgets.cola(getContext()).toString()));
        } catch (JSONException e) {
            ret.put("items", new JSArray());
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void confirmarCola(PluginCall call) {
        JSArray ids = call.getArray("ids");
        java.util.Set<String> set = new java.util.HashSet<>();
        try {
            if (ids != null) set.addAll(ids.<String>toList());
        } catch (JSONException e) {
            // ids mal formados: no se borra nada
        }
        Widgets.quitarDeCola(getContext(), set);
        Widgets.actualizarTodos(getContext());
        call.resolve();
    }

    /** La pantalla de permisos de Gym en Health Connect (si ya los negaste, Android no vuelve a preguntar). */
    @PluginMethod
    public void abrirPermisosSalud(PluginCall call) {
        try {
            getContext().startActivity(SaludNativa.intentPermisosApp(getContext()));
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir Health Connect");
        }
    }

    /** Diagnóstico: versión del APK, Health Connect, widgets puestos y aviso de pasos. */
    @PluginMethod
    public void estado(PluginCall call) {
        SaludNativa.estado(getContext(), r -> responder(call, r));
    }

    /** Pasos por día, sueño por noche y carreras (con distancia) de los últimos días. */
    @PluginMethod
    public void leerSalud(PluginCall call) {
        SaludNativa.leer(getContext(), call.getInt("dias", 7), r -> responder(call, r));
    }

    /** Abre la pantalla de permisos de Health Connect (con "en segundo plano" si se pide). */
    @PluginMethod
    public void conectarSalud(PluginCall call) {
        Intent i = SaludNativa.intentPermisos(getContext(), Boolean.TRUE.equals(call.getBoolean("fondo", false)));
        if (i == null) {
            SaludNativa.estado(getContext(), r -> responder(call, r));
            return;
        }
        try {
            startActivityForResult(call, i, "permisosListos");
        } catch (Exception e) {
            call.reject("No se pudo abrir Health Connect");
        }
    }

    @ActivityCallback
    private void permisosListos(PluginCall call, ActivityResult result) {
        if (call == null) return;
        SaludNativa.estado(getContext(), r -> responder(call, r));
    }

    @PluginMethod
    public void configurarPasos(PluginCall call) {
        PasosAviso.configurar(
            getContext(),
            Boolean.TRUE.equals(call.getBoolean("activo", false)),
            call.getInt("meta", 7000),
            call.getInt("hora", 17),
            call.getInt("minuto", 0),
            Boolean.TRUE.equals(call.getBoolean("laborales", true))
        );
        SaludNativa.estado(getContext(), r -> responder(call, r));
    }

    /** Paso 1 de guardar un archivo: el texto se queda en la caché (puede pesar varios MB y no cabe en el Intent). */
    @PluginMethod
    public void prepararArchivo(PluginCall call) {
        String texto = call.getString("texto");
        if (texto == null) {
            call.reject("Falta el texto");
            return;
        }
        try (OutputStream o = new FileOutputStream(archivoListo())) {
            o.write(texto.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            call.reject("Sin espacio en el celular");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    /** Paso 2: Android pregunta dónde (Descargas, Drive…) y ahí se copia. No pide permisos. */
    @PluginMethod
    public void guardarArchivo(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("tipo", "application/json"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("nombre", "gym-respaldo.json"));
        try {
            startActivityForResult(call, i, "archivoElegido");
        } catch (Exception e) {
            call.reject("Este celular no deja elegir dónde guardar");
        }
    }

    @ActivityCallback
    private void archivoElegido(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri destino = result.getData() == null ? null : result.getData().getData();
        JSObject ret = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || destino == null) {
            archivoListo().delete();
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }
        // Fuera del hilo de la pantalla: Drive puede tardar en recibirlo
        new Thread(() -> {
            try (InputStream de = new FileInputStream(archivoListo());
                 OutputStream a = getContext().getContentResolver().openOutputStream(destino)) {
                if (a == null) throw new IOException("sin destino");
                byte[] b = new byte[8192];
                for (int n; (n = de.read(b)) > 0; ) a.write(b, 0, n);
                a.flush();
                ret.put("ok", true);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("No se pudo escribir el archivo");
            } finally {
                archivoListo().delete();
            }
        }).start();
    }

    private File archivoListo() {
        return new File(getContext().getCacheDir(), "por-guardar.tmp");
    }

    private static void responder(PluginCall call, JSONObject r) {
        try {
            call.resolve(JSObject.fromJSONObject(r));
        } catch (JSONException e) {
            call.reject(e.getMessage());
        }
    }

    /** Accesos directos al mantener presionado el ícono (dinámicos: aparecen después de abrir la app una vez). */
    static void ponerAccesos(Context c) {
        ShortcutManager sm = c.getSystemService(ShortcutManager.class);
        if (sm == null) return;
        List<ShortcutInfo> lista = new ArrayList<>();
        lista.add(acceso(c, "peso", "Registrar peso", R.drawable.ic_sc_peso));
        lista.add(acceso(c, "comida", "Añadir comida", R.drawable.ic_sc_comida));
        lista.add(acceso(c, "entrenar", "Empezar entrenamiento", R.drawable.ic_sc_entrenar));
        try {
            sm.setDynamicShortcuts(lista);
        } catch (Exception e) {
            // Algunos launchers limitan los accesos directos; la app funciona igual sin ellos
        }
    }

    private static ShortcutInfo acceso(Context c, String id, String nombre, int icono) {
        return new ShortcutInfo.Builder(c, id)
            .setShortLabel(nombre)
            .setLongLabel(nombre)
            .setIcon(Icon.createWithResource(c, icono))
            .setIntent(Widgets.intentAccion(c, id))
            .build();
    }
}
