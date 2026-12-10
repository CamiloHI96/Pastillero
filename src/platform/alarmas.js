/**
 * Programador nativo de alarmas locales por dosis (@capacitor/local-notifications).
 * Agrupa horarios exactos, respeta modo discreto en pantalla bloqueada y es idempotente.
 */
import { LocalNotifications } from '@capacitor/local-notifications';
import { esAndroidNativo, esPlataformaNativa } from './entorno.js';
import { formatearHora12h } from '../utils/horariosPlan.js';
import { calcularTomasPendientesDia, construirSetTomasResueltas, obtenerHorasEfectivasMed } from '../utils/adherenciaUtils.js';
import { registrarLog } from '../utils/logger.js';

const CANAL_DOSIS_ID = 'pastillero_dosis';
const RETRASO_REFUERZO_MS = 30 * 60 * 1000;
const MAX_ALARMAS_PROGRAMADAS = 64;

function esModoDiscreto(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  return !storage || storage.getItem('pastillero_alarmas_discretas') !== 'false';
}

/**
 * Agrupa horas sugeridas válidas (HH:mm) de medicamentos activos ordenadas cronológicamente.
 */
export function resumirHorasAlarmas(medicamentos = []) {
  const porHora = new Map();
  for (const med of medicamentos) {
    if (!med?.activo) continue;
    for (const hRaw of obtenerHorasEfectivasMed(med)) {
      const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(hRaw || '').trim());
      if (!m) continue;
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      const hhmm = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      if (!porHora.has(hhmm)) {
        porHora.set(hhmm, { hh, mm, hhmm, hora12: formatearHora12h(hhmm), nombres: [] });
      }
      const entrada = porHora.get(hhmm);
      if (med.nombre && !entrada.nombres.includes(med.nombre)) {
        entrada.nombres.push(med.nombre);
      }
    }
  }
  return Array.from(porHora.values()).sort((a, b) => a.hh * 60 + a.mm - (b.hh * 60 + b.mm));
}

function agregarABucketAlarma(buckets, clave, datos) {
  if (!buckets.has(clave)) {
    buckets.set(clave, { ...datos, nombres: [] });
  }
  const bucket = buckets.get(clave);
  if (datos.nombre && !bucket.nombres.includes(datos.nombre)) {
    bucket.nombres.push(datos.nombre);
  }
}

/**
 * Construye notificaciones exactas en ventana móvil (principal + refuerzo +30m + resumen 21:00)
 * omitiendo dosis ya confirmadas en historial y respetando frecuencia/fechaFin real.
 */
export function construirNotificacionesAlarmas(
  medicamentos = [],
  { discreto = true, historial = [], ahora = new Date(), diasVentana = 7 } = {}
) {
  const activos = (medicamentos || []).filter(m => m?.activo !== false);
  if (activos.length === 0) return [];

  const tomadasSet = construirSetTomasResueltas(historial);
  const buckets = new Map();
  const eventos = [];

  for (let offset = 0; offset < diasVentana; offset++) {
    const dia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + offset, 12, 0, 0);
    const pendientesDia = calcularTomasPendientesDia(activos, historial, dia, {
      respetarCreacion: false,
      tomadasSet
    });
    if (pendientesDia.length === 0) continue;

    for (const { medicamento: med, horaSugerida } of pendientesDia) {
      const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(horaSugerida || '').trim());
      if (!m) continue;
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      const hora12 = formatearHora12h(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);

      const tsPrincipal = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hh, mm, 0, 0).getTime();
      if (tsPrincipal > ahora.getTime()) {
        agregarABucketAlarma(buckets, `${tsPrincipal}_principal`, {
          ts: tsPrincipal,
          tipo: 'principal',
          hora12,
          nombre: med.nombre
        });
      }

      const tsRefuerzo = tsPrincipal + RETRASO_REFUERZO_MS;
      if (tsRefuerzo > ahora.getTime()) {
        agregarABucketAlarma(buckets, `${tsRefuerzo}_refuerzo`, {
          ts: tsRefuerzo,
          tipo: 'refuerzo',
          hora12,
          nombre: med.nombre
        });
      }
    }

    const tsResumen = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 21, 0, 0, 0).getTime();
    if (tsResumen > ahora.getTime()) {
      eventos.push({
        ts: tsResumen,
        tipo: 'resumen',
        title: 'Resumen nocturno Pastillero',
        body: discreto
          ? 'Revisa Pastillero: aún tienes toma(s) pendientes hoy por confirmar.'
          : `Aún te quedan ${pendientesDia.length} ${pendientesDia.length === 1 ? 'toma pendiente' : 'tomas pendientes'} hoy.`
      });
    }
  }

  for (const item of buckets.values()) {
    const listaCorta = item.nombres.slice(0, 3).join(', ') + (item.nombres.length > 3 ? ` (+${item.nombres.length - 3})` : '');
    const esRefuerzo = item.tipo === 'refuerzo';
    eventos.push({
      ts: item.ts,
      tipo: item.tipo,
      title: esRefuerzo
        ? (discreto ? 'Recordatorio pendiente · Pastillero' : `Toma atrasada (${item.hora12})`)
        : (discreto ? 'Recordatorio Pastillero' : `Hora de tus medicamentos (${item.hora12})`),
      body: esRefuerzo
        ? (discreto
            ? `Aún tienes pendiente tu toma programada de las ${item.hora12}.`
            : `No has confirmado ${listaCorta} de las ${item.hora12}.`)
        : (discreto
            ? `Tienes toma(s) programadas a las ${item.hora12}. Abre Pastillero para confirmar.`
            : `${listaCorta} · ${item.hora12}`)
    });
  }

  return eventos
    .sort((a, b) => a.ts - b.ts)
    .slice(0, MAX_ALARMAS_PROGRAMADAS)
    .map((ev, idx) => ({
      id: 10000 + idx,
      tipo: ev.tipo,
      title: ev.title,
      body: ev.body,
      channelId: CANAL_DOSIS_ID,
      schedule: {
        at: new Date(ev.ts),
        allowWhileIdle: true
      }
    }));
}

export async function cancelarTodasAlarmasNativas() {
  if (!esPlataformaNativa()) return 0;
  try {
    const pendientes = await LocalNotifications.getPending();
    if (pendientes?.notifications?.length > 0) {
      await LocalNotifications.cancel({
        notifications: pendientes.notifications.map(n => ({ id: n.id }))
      });
      return pendientes.notifications.length;
    }
  } catch (err) {
    console.warn('[Pastillero Alarmas] Error cancelando pendientes:', err);
  }
  return 0;
}

export function necesitaPermisosAlarmasNativas(
  estadoPermiso,
  esNativo = esPlataformaNativa(),
  esAndroid = esAndroidNativo()
) {
  if (!esNativo || !estadoPermiso) {
    return { faltaPermiso: false, faltaExacto: false, necesitaAlgo: false };
  }
  const faltaPermiso = Boolean(
    estadoPermiso.permiso && estadoPermiso.permiso !== 'granted' && estadoPermiso.permiso !== 'web'
  );
  const faltaExacto = Boolean(esAndroid && estadoPermiso.exacto === 'denied');
  return { faltaPermiso, faltaExacto, necesitaAlgo: faltaPermiso || faltaExacto };
}

async function asegurarCanalNotificaciones(discreto = esModoDiscreto()) {
  if (!esAndroidNativo()) return;
  await LocalNotifications.createChannel({
    id: CANAL_DOSIS_ID,
    name: 'Recordatorios de Medicamentos',
    description: 'Alertas diarias programadas para tus tomas',
    importance: 5,
    visibility: discreto ? 0 : 1,
    vibration: true
  }).catch(() => {});
}

export async function consultarEstadoPermisoAlarmas() {
  if (!esPlataformaNativa()) return { permiso: 'web', exacto: 'web' };
  const perm = await LocalNotifications.checkPermissions();
  let exacto = 'granted';
  if (esAndroidNativo() && typeof LocalNotifications.checkExactNotificationSetting === 'function') {
    const res = await LocalNotifications.checkExactNotificationSetting();
    exacto = res?.exact_alarm || 'denied';
  }
  return { permiso: perm?.display || 'prompt', exacto };
}

/**
 * Solicita el permiso de notificaciones en plataforma nativa y prepara el canal de dosis al instalar/abrir.
 */
export async function solicitarPermisosAlarmasInicio() {
  if (!esPlataformaNativa()) return { permiso: 'web', exacto: 'web', solicitado: false };
  let { permiso, exacto } = await consultarEstadoPermisoAlarmas();
  let solicitado = false;
  if (permiso !== 'granted') {
    const req = await LocalNotifications.requestPermissions();
    permiso = req?.display || permiso;
    solicitado = true;
  }
  if (permiso === 'granted') {
    await asegurarCanalNotificaciones();
  }
  if (esAndroidNativo() && typeof LocalNotifications.checkExactNotificationSetting === 'function') {
    const res = await LocalNotifications.checkExactNotificationSetting().catch(() => null);
    if (res?.exact_alarm) exacto = res.exact_alarm;
  }
  return { permiso, exacto, solicitado };
}

export async function abrirAjusteAlarmasExactas() {
  if (!esAndroidNativo() || typeof LocalNotifications.changeExactNotificationSetting !== 'function') return null;
  return LocalNotifications.changeExactNotificationSetting();
}

/**
 * Reprograma de forma idempotente todas las alarmas locales en Android/iOS según medicamentos e historial.
 */
export async function sincronizarAlarmasNativas(
  medicamentos = [],
  { solicitarPermiso = false, historial = [] } = {}
) {
  if (!esPlataformaNativa()) return { programadas: 0, permiso: 'web', exacto: 'web' };

  await cancelarTodasAlarmasNativas();

  let { permiso, exacto } = await consultarEstadoPermisoAlarmas();
  if (permiso !== 'granted' && solicitarPermiso) {
    const req = await LocalNotifications.requestPermissions();
    permiso = req?.display || permiso;
  }
  if (permiso !== 'granted') {
    return { programadas: 0, permiso, exacto };
  }

  const discreto = esModoDiscreto();
  await asegurarCanalNotificaciones(discreto);

  const notificaciones = construirNotificacionesAlarmas(medicamentos, { discreto, historial }).map(
    ({ tipo: _tipo, ...notif }) => notif
  );
  if (notificaciones.length > 0) {
    await LocalNotifications.schedule({ notifications: notificaciones });
    registrarLog('SISTEMA', 'ALARMAS_PROGRAMADAS', `${notificaciones.length} alarma(s) nativa(s) activa(s)`);
  }
  return { programadas: notificaciones.length, permiso, exacto };
}
