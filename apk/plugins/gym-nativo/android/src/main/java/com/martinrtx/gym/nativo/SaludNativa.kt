package com.martinrtx.gym.nativo

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import kotlin.reflect.KClass
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/** Lo que la app recibe de lo nativo (Java lo usa con una lambda). */
fun interface Respuesta {
    fun listo(r: JSONObject)
}

/**
 * Health Connect solo lectura y SOLO el peso (APK 12, diciembre 2026): los pasos, el sueño y los trotes ya salen del
 * reloj Garmin (hoja "Garmin 2026"), así que aquí ya no se piden ni se leen.
 *  - leer: cada pesaje de los últimos días con su hora y la app de donde vino; la app elige el de la báscula
 *  - estado: lo que ve el diagnóstico de Ajustes (permiso de peso, widgets, versión del APK)
 */
object SaludNativa {

    private val alcance = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val LECTURA: Set<String> = setOf(HealthPermission.getReadPermission(WeightRecord::class))
    private val WIDGETS = mapOf(
        "proteina" to ProteinaWidget::class.java,
        "hoy" to HoyWidget::class.java,
        "carrera" to CarreraWidget::class.java,
        "semana" to SemanaWidget::class.java,
        "reloj" to RelojWidget::class.java,
    )

    private fun cliente(c: Context): HealthConnectClient? =
        if (HealthConnectClient.getSdkStatus(c) == HealthConnectClient.SDK_AVAILABLE) HealthConnectClient.getOrCreate(c) else null

    /** Pantalla de permisos de Health Connect: solo leer el peso (fondo ya no se usa; se deja el parámetro por compatibilidad). */
    @JvmStatic
    fun intentPermisos(c: Context, @Suppress("UNUSED_PARAMETER") fondo: Boolean): Intent? {
        cliente(c) ?: return null
        return PermissionController.createRequestPermissionResultContract().createIntent(c, LECTURA)
    }

    @JvmStatic
    fun estado(c: Context, r: Respuesta) {
        alcance.launch { r.listo(seguro { estadoAhora(c) }) }
    }

    @JvmStatic
    fun leer(c: Context, dias: Int, r: Respuesta) {
        alcance.launch { r.listo(seguro { leerAhora(c, dias.coerceIn(1, 30)) }) }
    }

    private suspend fun seguro(f: suspend () -> JSONObject): JSONObject = try {
        f()
    } catch (e: Throwable) {
        JSONObject().put("ok", false).put("error", e.javaClass.simpleName + ": " + (e.message ?: ""))
    }

    private fun corto(p: String) = p.substringAfterLast('.')

    private suspend fun estadoAhora(c: Context): JSONObject {
        val o = JSONObject().put("ok", true).put("soloPeso", true)
        val sdk = HealthConnectClient.getSdkStatus(c)
        o.put("sdk", when (sdk) {
            HealthConnectClient.SDK_AVAILABLE -> "disponible"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "actualizar"
            else -> "no"
        })
        try {
            val pi = c.packageManager.getPackageInfo(c.packageName, 0)
            o.put("apk", pi.versionName ?: "")
        } catch (e: Exception) {
            o.put("apk", "")
        }
        // Si Health Connect falla un momento (se está actualizando), lo demás del diagnóstico sigue saliendo
        try {
            val cl = cliente(c)
            if (cl != null) {
                val dados = cl.permissionController.getGrantedPermissions()
                o.put("permisos", JSONArray(LECTURA.filter { it in dados }.map { corto(it) }))
                o.put("faltan", JSONArray(LECTURA.filter { it !in dados }.map { corto(it) }))
            }
        } catch (e: Exception) {
            o.put("errorHC", e.javaClass.simpleName + ": " + (e.message ?: ""))
        }
        o.put("notificaciones", PasosAviso.notificacionesActivas(c))
        val am = AppWidgetManager.getInstance(c)
        val w = JSONObject()
        WIDGETS.forEach { (k, cls) -> w.put(k, am.getAppWidgetIds(ComponentName(c, cls))?.size ?: 0) }
        o.put("widgets", w)
        o.put("widgetsTs", Widgets.datos(c)?.optLong("ts", 0L) ?: 0L)
        o.put("cola", Widgets.cola(c).length())
        o.put("pasos", PasosAviso.config(c))
        return o
    }

    /** Cada pesaje de los últimos días (de cualquier app: la app web se queda solo con los de la báscula). */
    private suspend fun leerAhora(c: Context, dias: Int): JSONObject {
        val cl = cliente(c) ?: return JSONObject().put("ok", false).put("error", "Health Connect no está disponible")
        val dados = cl.permissionController.getGrantedPermissions()
        val o = JSONObject().put("ok", true).put("soloPeso", true).put("ts", System.currentTimeMillis())
        val errores = JSONArray()
        val pesos = JSONArray()
        val fuentes = linkedSetOf<String>()
        val permiso = HealthPermission.getReadPermission(WeightRecord::class) in dados
        if (permiso) {
            try {
                val desde = LocalDate.now(ZoneId.systemDefault()).minusDays(dias.toLong()).atStartOfDay(ZoneId.systemDefault()).toInstant()
                todos(cl, WeightRecord::class, TimeRangeFilter.between(desde, Instant.now())).forEach { w ->
                    val app = w.metadata.dataOrigin.packageName
                    fuentes.add(app)
                    pesos.put(JSONObject().put("ts", w.time.toString()).put("kg", w.weight.inKilograms).put("fuente", app))
                }
            } catch (e: Exception) {
                errores.put("peso: " + (e.message ?: e.javaClass.simpleName))
            }
        }
        o.put("permisoPeso", permiso).put("pesos", pesos).put("fuentesPeso", JSONArray(fuentes.toList())).put("errores", errores)
        return o
    }

    /** Todas las páginas de una lectura (Health Connect entrega de a 1000 como máximo). */
    private suspend fun <T : Record> todos(cl: HealthConnectClient, tipo: KClass<T>, rango: TimeRangeFilter): List<T> {
        val lista = mutableListOf<T>()
        var token: String? = null
        do {
            val r = cl.readRecords(ReadRecordsRequest(tipo, rango, pageSize = 500, pageToken = token))
            lista.addAll(r.records)
            token = r.pageToken
        } while (token != null && lista.size < 5000)
        return lista
    }

    /**
     * Pantalla de permisos de Gym dentro de Health Connect (para cuando ya negaste 2 veces y Android no vuelve a preguntar).
     * Android 14+: la del sistema para esta app; antes: la app de Health Connect.
     */
    @JvmStatic
    fun intentPermisosApp(c: Context): Intent {
        val i = if (Build.VERSION.SDK_INT >= 34)
            Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS").putExtra(Intent.EXTRA_PACKAGE_NAME, c.packageName)
        else Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
        return i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    /** Pasos de hoy (aviso nativo de las 5 pm, ya apagado: sin permiso de pasos lanza SecurityException y PasosAviso la atrapa). */
    suspend fun pasosHoy(c: Context): Long? {
        val cl = cliente(c) ?: return null
        val r = cl.aggregate(
            AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(LocalDate.now().atStartOfDay(), LocalDateTime.now()))
        )
        if (r.dataOrigins.isEmpty()) return null
        return r[StepsRecord.COUNT_TOTAL] ?: 0L
    }
}
