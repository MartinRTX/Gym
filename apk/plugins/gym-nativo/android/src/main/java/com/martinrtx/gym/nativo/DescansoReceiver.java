package com.martinrtx.gym.nativo;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** La alarma del final del descanso y los botones de su notificación (funcionan con la app cerrada). */
public class DescansoReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        Context c = context.getApplicationContext();
        if (Descanso.ACCION_FIN.equals(a)) {
            Descanso.terminar(c);
            return;
        }
        if (Descanso.ACCION_SUMAR.equals(a)) Descanso.sumar(c);
        else if (Descanso.ACCION_OMITIR.equals(a)) Descanso.quitar(c, true);
        else return;
        GymNativoPlugin.avisarTemporizador(c);
    }
}
