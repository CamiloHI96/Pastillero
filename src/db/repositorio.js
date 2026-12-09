/**
 * Repositorio único de persistencia: usa SQLite cifrado (SQLCipher) en Android/iOS nativo
 * y almacenamiento local web ligero en previsualización de navegador en PC.
 */
import { esPlataformaNativa } from '../platform/entorno.js';
import { sincronizarAlarmasNativas, cancelarTodasAlarmasNativas } from '../platform/alarmas.js';
import { sqliteStorage } from './sqliteStorage.js';
import { webFallbackStorage } from './webFallbackStorage.js';
import { registrarLog } from '../utils/logger.js';

export const SYNC_CHANNEL_NAME = 'pastillero_sync';

export function notificarSyncEntrePestanas(motivo = 'cambio') {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const canal = new BroadcastChannel(SYNC_CHANNEL_NAME);
    canal.postMessage({ motivo, ts: Date.now() });
    canal.close();
  } catch {
    // Entornos sin soporte BroadcastChannel
  }
}

export function obtenerMotorBD() {
  return esPlataformaNativa() ? sqliteStorage : webFallbackStorage;
}

export async function solicitarAlmacenamientoPersistente() {
  if (esPlataformaNativa()) return true;
  if (typeof window !== 'undefined' && navigator.storage?.persist) {
    try {
      return (await navigator.storage.persisted()) || (await navigator.storage.persist());
    } catch {
      return false;
    }
  }
  return false;
}

export async function leerPacienteYMedicamentos() {
  const motor = obtenerMotorBD();
  const [paciente, medicamentos] = await Promise.all([
    motor.leerPaciente(),
    motor.listarMedicamentos()
  ]);
  return { paciente: paciente || null, medicamentos: medicamentos || [] };
}

export async function leerHistorialVentana({ completo = false, limite = 250 } = {}) {
  const motor = obtenerMotorBD();
  const [lista, total] = await Promise.all([
    motor.listarHistorial(completo ? null : limite),
    motor.contarHistorial()
  ]);
  return { lista: lista || [], total: total || 0 };
}

export async function leerMedicamentosYHistorial({ completo = false, limite = 250 } = {}) {
  const motor = obtenerMotorBD();
  const [medicamentos, histRes] = await Promise.all([
    motor.listarMedicamentos(),
    leerHistorialVentana({ completo, limite })
  ]);
  return {
    medicamentos: medicamentos || [],
    historial: histRes.lista,
    totalHistorial: histRes.total
  };
}

export async function guardarPacienteBD(datosPaciente) {
  await obtenerMotorBD().guardarPaciente({ ...datosPaciente, id: 1 });
  notificarSyncEntrePestanas('paciente');
}

export async function resincronizarAlarmasBD() {
  const meds = await obtenerMotorBD().listarMedicamentos();
  await sincronizarAlarmasNativas(meds).catch(() => {});
}

export async function crearMedicamentoBD(datosMedicamento) {
  const id = await obtenerMotorBD().crearMedicamento({
    ...datosMedicamento,
    activo: true,
    creadoEn: datosMedicamento.creadoEn || new Date().toISOString()
  });
  await resincronizarAlarmasBD();
  notificarSyncEntrePestanas('medicamento_creado');
  return id;
}

export async function actualizarMedicamentoBD(id, cambios) {
  await obtenerMotorBD().actualizarMedicamento(id, cambios);
  await resincronizarAlarmasBD();
  notificarSyncEntrePestanas('medicamento_actualizado');
}

export async function eliminarMedicamentoBD(id) {
  await obtenerMotorBD().eliminarMedicamento(id);
  await resincronizarAlarmasBD();
  notificarSyncEntrePestanas('medicamento_eliminado');
}

export async function sumarStockMedicamentoExistenteBD(medExistente, nuevoMed) {
  await obtenerMotorBD().actualizarMedicamento(medExistente.id, {
    stock: (medExistente.stock || 0) + nuevoMed.stock,
    dosis: nuevoMed.dosis || medExistente.dosis,
    horasProgramadas: nuevoMed.horasProgramadas
  });
  registrarLog('STOCK', 'STOCK_SUMADO_DUPLICADO', `${medExistente.nombre} (+${nuevoMed.stock} unidades)`);
  notificarSyncEntrePestanas('medicamento_duplicado_sumado');
}

export async function borrarTodaLaBaseLocal() {
  await obtenerMotorBD().limpiarTodo();
  await cancelarTodasAlarmasNativas().catch(() => {});
  notificarSyncEntrePestanas('reset_total');
}
