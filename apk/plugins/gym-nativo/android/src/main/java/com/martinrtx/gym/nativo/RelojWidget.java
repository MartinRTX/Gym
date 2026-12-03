package com.martinrtx.gym.nativo;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** Tu reloj (v11.3): Body Battery, sueño de anoche, HRV y pasos, con la lectura de «Cómo vas» (Bien / Normal / Ve suave). */
public class RelojWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        JSONObject d = Widgets.datos(c);
        for (int id : ids) m.updateAppWidget(id, vista(c, d));
    }

    private static String texto(JSONObject r, String k) {
        return r.has(k) && !r.isNull(k) ? r.optString(k, "—") : "—";
    }

    static RemoteViews vista(Context c, JSONObject d) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_reloj);
        JSONObject r = d == null ? null : d.optJSONObject("reloj");
        if (r == null) {
            v.setTextViewText(R.id.w_estado, "");
            v.setTextViewText(R.id.w_titulo, "Conecta tu reloj en Ajustes › Reloj Garmin");
            for (int id : new int[] { R.id.w_bb, R.id.w_sueno_r, R.id.w_hrv, R.id.w_pasos_r }) v.setTextViewText(id, "—");
        } else {
            String estado = r.optString("estado", "");
            v.setTextViewText(R.id.w_estado, "bien".equals(estado) ? "· BIEN" : "cuidado".equals(estado) ? "· VE SUAVE" : "normal".equals(estado) ? "· NORMAL" : "");
            int color = "bien".equals(estado) ? R.color.w_ok : "cuidado".equals(estado) ? R.color.w_ambar : R.color.w_suave;
            if (android.os.Build.VERSION.SDK_INT >= 31) v.setColorStateList(R.id.w_estado, "setTextColor", color);
            else v.setTextColor(R.id.w_estado, c.getColor(color));
            v.setTextViewText(R.id.w_bb, texto(r, "bb"));
            v.setTextViewText(R.id.w_sueno_r, texto(r, "sueno"));
            v.setTextViewText(R.id.w_hrv, texto(r, "hrv"));
            v.setTextViewText(R.id.w_pasos_r, texto(r, "pasos"));
            String t = r.optString("titulo", "");
            v.setTextViewText(R.id.w_titulo, t);
            v.setViewVisibility(R.id.w_titulo, t.isEmpty() ? View.GONE : View.VISIBLE);
        }
        v.setOnClickPendingIntent(R.id.w_raiz, Widgets.abrir(c, "reloj", 501));
        Widgets.aviso(v, d);
        return v;
    }
}
