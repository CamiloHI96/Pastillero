/**
 * Programador nativo de alarmas locales por dosis (@capacitor/local-notifications).
 * Agrupa horarios exactos, respeta modo discreto en pantalla bloqueada y es idempotente.
 */
import { LocalNotifications } from '@capacitor/local-notifications';
import { esAndroidNativo, esPlataformaNativa } from './entorno.js';
import { formatearHora12h } from '../utils/horariosPlan.js';
import { registrarLog } from '../utils/logger.js';

export const ALARMAS_ACTIVAS_KEY = 'pastillero_alarmas_activas';
export const ALARMAS_DISCRETAS_KEY = 'pastillero_alarmas_discretas';
const CANAL_DOSIS_ID = 'pastillero_dosis';

export function esAlarmasNativasActivas(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  return !storage || storage.getItem(ALARMAS_ACTIVAS_KEY) !== 'false';
}

export function cambiarAlarmasNativasActivas(activo, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (storage) storage.setItem(ALARMAS_ACTIVAS_KEY, activo ? 'true' : 'false');
  return Boolean(activo);
}

export function esAlarmasDiscretas(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  return !storage || storage.getItem(ALARMAS_DISCRETAS_KEY) !== 'false';
}

export function cambiarAlarmasDiscretas(discreto, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (storage) storage.setItem(ALARMAS_DISCRETAS_KEY, discreto ? 'true' : 'false');
  return Boolean(discreto);
}

/**
 * Agrupa horas sugeridas válidas (HH:mm) de medicamentos activos ordenadas cronológicamente.
 */
export function resumirHorasAlarmas(medicamentos = []) {
  const porHora = new Map();
  for (const med of medicamentos) {
    if (!med?.activo || !Array.isArray(med.horasSugeridas)) continue;
    for (const hRaw of med.horasSugeridas) {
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

/**
 * Construye los objetos de notificación programada listos para Capacitor LocalNotifications.
 */
export function construirNotificacionesAlarmas(medicamentos = [], { discreto = true } = {}) {
  const franjas = resumirHorasAlarmas(medicamentos);
  return franjas.map(({ hh, mm, hora12, nombres }) => {
    const id = 10000 + hh * 60 + mm;
    const listaCorta = nombres.slice(0, 3).join(', ') + (nombres.length > 3 ? ` (+${nombres.length - 3})` : '');
    return {
      id,
      title: discreto ? 'Recordatorio Pastillero' : `Hora de tus medicamentos (${hora12})`,
      body: discreto
        ? `Tienes toma(s) programadas a las ${hora12}. Abre Pastillero para confirmar.`
        : `${listaCorta} · ${hora12}`,
      channelId: CANAL_DOSIS_ID,
      schedule: {
        on: { hour: hh, minute: mm },
        repeats: true,
        allowWhileIdle: true
      }
    };
  });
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

export async function abrirAjusteAlarmasExactas() {
  if (!esAndroidNativo() || typeof LocalNotifications.changeExactNotificationSetting !== 'function') return null;
  return LocalNotifications.changeExactNotificationSetting();
}

/**
 * Reprograma de forma idempotente todas las alarmas locales en Android/iOS según medicamentos activos.
 */
export async function sincronizarAlarmasNativas(medicamentos = [], { solicitarPermiso = false } = {}) {
  if (!esPlataformaNativa()) return { programadas: 0, permiso: 'web', exacto: 'web' };

  await cancelarTodasAlarmasNativas();
  if (!esAlarmasNativasActivas()) {
    return { programadas: 0, permiso: 'disabled', exacto: 'disabled' };
  }

  let { permiso, exacto } = await consultarEstadoPermisoAlarmas();
  if (permiso !== 'granted' && solicitarPermiso) {
    const req = await LocalNotifications.requestPermissions();
    permiso = req?.display || permiso;
  }
  if (permiso !== 'granted') {
    return { programadas: 0, permiso, exacto };
  }

  if (esAndroidNativo()) {
    await LocalNotifications.createChannel({
      id: CANAL_DOSIS_ID,
      name: 'Recordatorios de Medicamentos',
      description: 'Alertas diarias programadas para tus tomas',
      importance: 5,
      visibility: esAlarmasDiscretas() ? 0 : 1,
      vibration: true
    }).catch(() => {});
  }

  const notificaciones = construirNotificacionesAlarmas(medicamentos, { discreto: esAlarmasDiscretas() });
  if (notificaciones.length > 0) {
    await LocalNotifications.schedule({ notifications: notificaciones });
    registrarLog('SISTEMA', 'ALARMAS_PROGRAMADAS', `${notificaciones.length} alarma(s) nativa(s) activa(s)`);
  }
  return { programadas: notificaciones.length, permiso, exacto };
}
