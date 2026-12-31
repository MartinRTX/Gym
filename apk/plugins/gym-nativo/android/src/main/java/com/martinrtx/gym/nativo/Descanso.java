package com.martinrtx.gym.nativo;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.JSObject;

/**
 * El descanso entre series en la barra de notificaciones (v13.9), como el temporizador del Reloj: cuenta regresiva, +30 s y Omitir.
 * Android lleva la cuenta (Chronometer), así que corre con la app cerrada y sin gastar batería. En Android 16 o más nuevo pide salir
 * también arriba, junto a la hora, y en la pantalla bloqueada (notificación "promovida"); en los demás es una notificación fija normal.
 * Al llegar a cero la reemplaza el aviso «¡Siguiente serie!», con el canal de siempre ("descanso").
 */
final class Descanso {

    static final String ACCION_FIN = "com.martinrtx.gym.nativo.DESCANSO_FIN";
    static final String ACCION_SUMAR = "com.martinrtx.gym.nativo.DESCANSO_SUMAR";
    static final String ACCION_OMITIR = "com.martinrtx.gym.nativo.DESCANSO_OMITIR";
    private static final String CANAL = "temporizador";
    private static final String CANAL_FIN = "descanso";
    private static final int ID = 701;
    private static final int ID_FIN = 702;
    private static final long SUMA = 30000L;
    private static final long MAXIMO = 60 * 60000L;

    private Descanso() {}

    /** Empieza (o cambia) el descanso. Devuelve false si las notificaciones de la app están apagadas. */
    static boolean iniciar(Context c, long fin, String texto, String alFinal, boolean avisar) {
        long ahora = System.currentTimeMillis();
        long tope = Math.min(fin, ahora + MAXIMO);
        Widgets.prefs(c).edit()
            .putLong("rest_fin", tope)
            .putString("rest_texto", texto)
            .putString("rest_al_final", alFinal)
            .putBoolean("rest_avisar", avisar)
            .putBoolean("rest_omitido", false)
            .apply();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(ID_FIN);
        programar(c, tope);
        return mostrar(c);
    }

    static void sumar(Context c) {
        SharedPreferences p = Widgets.prefs(c);
        long fin = p.getLong("rest_fin", 0);
        long ahora = System.currentTimeMillis();
        if (fin <= ahora) return;
        long nuevo = Math.min(fin + SUMA, ahora + MAXIMO);
        p.edit().putLong("rest_fin", nuevo).apply();
        programar(c, nuevo);
        mostrar(c);
    }

    /** Se quitó: desde la app (omitido = false) o con el botón de la notificación (true: la app se entera al volver). */
    static void quitar(Context c, boolean omitido) {
        Widgets.prefs(c).edit().putLong("rest_fin", 0).putBoolean("rest_omitido", omitido).apply();
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(boton(c, ACCION_FIN, 703));
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        nm.cancel(ID);
        nm.cancel(ID_FIN);
    }

    /** Llegó a cero: se va la cuenta y sale «¡Siguiente serie!» (si no apagaste ese aviso en Ajustes). */
    static void terminar(Context c) {
        SharedPreferences p = Widgets.prefs(c);
        long fin = p.getLong("rest_fin", 0);
        if (fin == 0 || fin > System.currentTimeMillis() + 1500) return;   // se quitó, o le sumaste tiempo
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        nm.cancel(ID);
        if (!p.getBoolean("rest_avisar", true) || !permitidas(c, nm)) return;
        if (nm.getNotificationChannel(CANAL_FIN) == null) {
            NotificationChannel canal = new NotificationChannel(CANAL_FIN, "Fin del descanso", NotificationManager.IMPORTANCE_HIGH);
            canal.setDescription("Te avisa cuando toca la siguiente serie");
            canal.enableVibration(true);
            canal.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(canal);
        }
        nm.notify(ID_FIN, new Notification.Builder(c, CANAL_FIN)
            .setSmallIcon(R.drawable.ic_noti_descanso)
            .setContentTitle("¡Siguiente serie!")
            .setContentText(p.getString("rest_al_final", ""))
            .setContentIntent(abrir(c))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setTimeoutAfter(10 * 60000L)
            .build());
    }

    static JSObject estado(Context c) {
        SharedPreferences p = Widgets.prefs(c);
        JSObject r = new JSObject();
        r.put("fin", p.getLong("rest_fin", 0));
        r.put("omitido", p.getBoolean("rest_omitido", false));
        return r;
    }

    private static boolean permitidas(Context c, NotificationManager nm) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        return nm.areNotificationsEnabled();
    }

    private static boolean mostrar(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || !permitidas(c, nm)) return false;
        SharedPreferences p = Widgets.prefs(c);
        long fin = p.getLong("rest_fin", 0);
        long falta = fin - System.currentTimeMillis();
        if (falta <= 0) return false;
        if (nm.getNotificationChannel(CANAL) == null) {
            // LOW: se ve en la barra y en la pantalla bloqueada, sin sonar ni vibrar cada vez que cambia
            NotificationChannel canal = new NotificationChannel(CANAL, "Descanso en curso", NotificationManager.IMPORTANCE_LOW);
            canal.setDescription("La cuenta regresiva entre series");
            canal.setShowBadge(false);
            canal.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(canal);
        }
        Bundle extra = new Bundle();
        extra.putBoolean("android.requestPromotedOngoing", true);   // Notification.EXTRA_REQUEST_PROMOTED_ONGOING (Android 16)
        nm.notify(ID, new Notification.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_noti_descanso)
            .setContentTitle("Descanso")
            .setContentText(p.getString("rest_texto", ""))
            .setWhen(fin)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_PROGRESS)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(abrir(c))
            .setTimeoutAfter(falta + 2000)
            .addExtras(extra)
            .addAction(accion(c, "+30 s", ACCION_SUMAR, 704))
            .addAction(accion(c, "Omitir", ACCION_OMITIR, 705))
            .build());
        return true;
    }

    private static void programar(Context c, long fin) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent pi = boton(c, ACCION_FIN, 703);
        am.cancel(pi);
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, pi);
    }

    private static PendingIntent boton(Context c, String accion, int codigo) {
        Intent i = new Intent(c, DescansoReceiver.class).setAction(accion);
        return PendingIntent.getBroadcast(c, codigo, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Notification.Action accion(Context c, String texto, String accion, int codigo) {
        return new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_noti_descanso), texto, boton(c, accion, codigo)).build();
    }

    /** La app como estaba (sin cambiarla de pantalla). */
    private static PendingIntent abrir(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i == null) i = new Intent().setPackage(c.getPackageName());
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 706, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
