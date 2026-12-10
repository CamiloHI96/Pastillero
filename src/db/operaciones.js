/**
 * Operaciones clínicas y atómicas de negocio sobre el repositorio activo (SQLite nativo o fallback web).
 */
import { obtenerMotorBD, notificarSyncEntrePestanas, SYNC_CHANNEL_NAME, resincronizarAlarmasBD } from './repositorio.js';
import { registrarLog } from '../utils/logger.js';
import { BACKUP_LAST_KEY } from '../utils/network.js';
import { esBackupCifrado } from '../utils/seguridadCrypto.js';

export { SYNC_CHANNEL_NAME, notificarSyncEntrePestanas };

const MAX_ARCHIVO_JSON_BYTES = 5 * 1024 * 1024;
const truncarTexto = (v, max = 120) => String(v || '').trim().slice(0, max);

/**
 * Registra una toma en historial y descuenta su cantidad del inventario en una transacción atómica.
 */
export async function registrarTomaEnBD(toma, ahoraIso = new Date().toISOString()) {
  if (!toma?.medicamento?.id) return 0;
  const cant = Math.max(1, Number(toma.cantidadPorToma) || Number(toma.medicamento.cantidadPorToma) || 1);
  await obtenerMotorBD().registrarTomaTransaccion(toma, ahoraIso, cant, 'tomado');
  await resincronizarAlarmasBD();
  registrarLog('TOMA', 'TOMA_REGISTRADA', `${toma.medicamento.nombre} (-${cant} un.)`);
  notificarSyncEntrePestanas('toma');
  return cant;
}

/**
 * Registra una toma como no tomada (con motivo breve) sin descontar inventario y cancelando recordatorios.
 */
export async function registrarNoTomadoEnBD(toma, motivo = '', ahoraIso = new Date().toISOString()) {
  if (!toma?.medicamento?.id) return '';
  const motivoLimpio = truncarTexto(motivo, 45);
  const estadoFinal = motivoLimpio ? `no_tomado:${motivoLimpio}` : 'no_tomado';
  await obtenerMotorBD().registrarTomaTransaccion(toma, ahoraIso, 0, estadoFinal);
  await resincronizarAlarmasBD();
  registrarLog('TOMA', 'TOMA_NO_TOMADA', `${toma.medicamento.nombre}${motivoLimpio ? ` (${motivoLimpio})` : ''}`);
  notificarSyncEntrePestanas('toma');
  return estadoFinal;
}

/**
 * Deshace una toma del historial y restituye las unidades al inventario del medicamento.
 */
export async function deshacerTomaEnBD(registroHistorial, cantidadFallback = 1, origenLog = 'TOMA_DESHECHA') {
  if (!registroHistorial?.id) return 0;
  const cantRestituir = Math.max(1, Number(registroHistorial.cantidadDescontada) || Number(cantidadFallback) || 1);
  const debeRestituir = !registroHistorial.estado || registroHistorial.estado === 'tomado';
  await obtenerMotorBD().deshacerTomaTransaccion(registroHistorial, cantRestituir, debeRestituir);
  await resincronizarAlarmasBD();

  const nombre = registroHistorial.medicamentoNombre || 'Medicamento';
  registrarLog('STOCK', origenLog, `${nombre} (+${cantRestituir} restituido)`);
  notificarSyncEntrePestanas('deshacer_toma');
  return cantRestituir;
}

/**
 * Actualiza el inventario de un medicamento sumando o corrigiendo el total y registra auditoría.
 */
export async function actualizarStockMedicamento(med, cantidad, modo = 'sumar', origen = '') {
  if (!med?.id) return 0;
  const motor = obtenerMotorBD();
  const actual = await motor.obtenerMedicamento(med.id);
  const stockBase = Number(actual?.stock ?? med.stock) || 0;
  const nuevoStock = modo === 'establecer' ? Math.max(0, cantidad) : stockBase + cantidad;
  await motor.actualizarMedicamento(med.id, { stock: nuevoStock });

  const sufijoOrigen = origen ? ` desde ${origen}` : '';
  registrarLog(
    'STOCK',
    modo === 'establecer' ? 'STOCK_CORREGIDO' : 'STOCK_RECARGADO',
    `${med.nombre} (${modo === 'establecer' ? '=' : '+'}${cantidad} un.${sufijoOrigen} -> Total: ${nuevoStock})`
  );
  notificarSyncEntrePestanas('stock');
  return nuevoStock;
}

/**
 * Construye el paquete portátil de copia de seguridad .json desde las tablas locales.
 */
export async function generarPaqueteBackup() {
  const motor = obtenerMotorBD();
  const [pacienteObj, medicamentos, historial] = await Promise.all([
    motor.leerPaciente(),
    motor.listarMedicamentos(),
    motor.listarHistorial(null)
  ]);

  return {
    app: 'Pastillero',
    version: '2.0.0',
    fechaExportacion: new Date().toISOString(),
    datos: {
      paciente: pacienteObj ? [pacienteObj] : [],
      medicamentos,
      historial
    }
  };
}

/**
 * Lee un archivo textual validando tamaño máximo (5 MB).
 */
export function leerArchivoTextoSeguro(archivo, maxBytes = MAX_ARCHIVO_JSON_BYTES) {
  return new Promise((resolve, reject) => {
    if (!archivo) {
      reject(new Error('No se seleccionó ningún archivo.'));
      return;
    }
    if (typeof archivo.size === 'number' && archivo.size > maxBytes) {
      reject(new Error('El archivo excede el tamaño máximo permitido (5 MB).'));
      return;
    }
    const lector = new FileReader();
    lector.onload = (ev) => resolve(String(ev.target?.result || ''));
    lector.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    lector.readAsText(archivo);
  });
}

/**
 * Lee y valida un archivo .json de copia de seguridad (plana o cifrada AES-256).
 */
export async function leerArchivoBackupJson(archivo) {
  const texto = await leerArchivoTextoSeguro(archivo);
  let contenido;
  try {
    contenido = JSON.parse(texto);
  } catch {
    throw new Error('El archivo seleccionado no es un JSON válido.');
  }
  return validarEstructuraBackup(contenido);
}

/**
 * Valida y sanea longitudes máximas de una copia de seguridad antes de restaurarla.
 */
export function validarEstructuraBackup(contenido) {
  if (esBackupCifrado(contenido)) {
    return { _cifrado: true, raw: contenido };
  }
  if (!contenido || !contenido.datos || !Array.isArray(contenido.datos.medicamentos)) {
    throw new Error('El archivo no tiene el formato válido de copia de Pastillero.');
  }

  const paciente = Array.isArray(contenido.datos.paciente)
    ? contenido.datos.paciente.slice(0, 1).map(p => ({
        ...p,
        id: 1,
        nombre: truncarTexto(p?.nombre, 80),
        apellido: truncarTexto(p?.apellido, 80),
        alergias: truncarTexto(p?.alergias, 200),
        contactoEmergenciaNombre: truncarTexto(p?.contactoEmergenciaNombre, 80),
        contactoEmergenciaTelefono: truncarTexto(p?.contactoEmergenciaTelefono, 30)
      }))
    : [];

  const medicamentos = contenido.datos.medicamentos.slice(0, 200).map(m => ({
    ...m,
    nombre: truncarTexto(m?.nombre || 'Medicamento', 120),
    dosis: truncarTexto(m?.dosis, 80),
    proposito: truncarTexto(m?.proposito, 120),
    indicacionToma: truncarTexto(m?.indicacionToma, 140),
    motivoOrden: truncarTexto(m?.motivoOrden, 200),
    stock: Math.max(0, Math.min(99999, parseInt(m?.stock, 10) || 0)),
    cantidadPorToma: Math.max(1, Math.min(20, parseInt(m?.cantidadPorToma, 10) || 1))
  }));

  const historial = Array.isArray(contenido.datos.historial)
    ? contenido.datos.historial.slice(0, 20000).map(h => ({
        ...h,
        medicamentoNombre: truncarTexto(h?.medicamentoNombre, 120),
        estado: h?.estado === 'tomado' || String(h?.estado || '').startsWith('no_tomado')
          ? String(h.estado).slice(0, 64)
          : 'tomado',
        cantidadDescontada: h?.estado === 'tomado' ? Math.max(1, Math.min(20, parseInt(h?.cantidadDescontada, 10) || 1)) : 0
      }))
    : [];

  return { paciente, medicamentos, historial };
}

/**
 * Sincroniza indicador redundante de PIN activo dentro de la ficha del paciente.
 */
export async function sincronizarMarcaPinEnBD(activo) {
  const motor = obtenerMotorBD();
  const actual = await motor.leerPaciente();
  if (actual) {
    await motor.guardarPaciente({ ...actual, proteccionPin: Boolean(activo) });
  } else if (activo) {
    await motor.guardarPaciente({ id: 1, proteccionPin: true });
  }
}

/**
 * Vacía historial y restituye las unidades tomadas al inventario en una transacción atómica.
 */
export async function vaciarHistorialConRestitucion() {
  const totalVaciado = await obtenerMotorBD().vaciarHistorialConRestitucionTransaccion();
  registrarLog('HISTORIAL', 'HISTORIAL_VACIADO_CON_RESTITUCION', `${totalVaciado} tomas vaciadas`);
  notificarSyncEntrePestanas('vaciar_historial');
  return totalVaciado;
}

/**
 * Elimina registros de historial anteriores a N meses.
 */
export async function depurarHistorialAntiguo(meses = 12) {
  const limite = new Date();
  limite.setMonth(limite.getMonth() - Math.max(1, meses));
  const eliminados = await obtenerMotorBD().depurarHistorialAnterior(limite.toISOString());
  if (eliminados > 0) {
    registrarLog('HISTORIAL', 'HISTORIAL_ANTIGUO_DEPURADO', `${eliminados} registros (> ${meses} meses) limpiados`);
    notificarSyncEntrePestanas('depurar_historial');
  }
  return eliminados;
}

/**
 * Carga 3 medicamentos demostrativos para explorar franjas, IA y SOS al instante.
 */
export async function cargarRecetaEjemploDemo() {
  const ahora = new Date().toISOString();
  const motor = obtenerMotorBD();
  const ejemplos = [
    {
      nombre: 'Omeprazol (Ejemplo)', nombreNormalizado: 'omeprazol ejemplo', dosis: '20 mg',
      cantidadPorToma: 1, tipoFormato: 'pastilla', tipoFrecuencia: 'diario', pauta: '1_dia',
      frecuenciaHoras: 24, stock: 28, proposito: 'Protege el estómago',
      indicacionToma: 'En ayunas con agua', bloquesHorarios: ['ayunas'], horasSugeridas: ['06:30'],
      motivoOrden: 'Funciona mejor 30 min antes del desayuno', activo: true, esEjemploDemo: true, creadoEn: ahora
    },
    {
      nombre: 'Losartán (Ejemplo)', nombreNormalizado: 'losartan ejemplo', dosis: '50 mg',
      cantidadPorToma: 1, tipoFormato: 'pastilla', tipoFrecuencia: 'diario', pauta: '1_dia',
      frecuenciaHoras: 24, stock: 30, proposito: 'Presión arterial',
      indicacionToma: 'Con o sin desayuno', bloquesHorarios: ['manana'], horasSugeridas: ['08:00'],
      motivoOrden: 'Ayuda a mantener horario constante cada mañana', activo: true, esEjemploDemo: true, creadoEn: ahora
    },
    {
      nombre: 'Atorvastatina (Ejemplo)', nombreNormalizado: 'atorvastatina ejemplo', dosis: '20 mg',
      cantidadPorToma: 1, tipoFormato: 'pastilla', tipoFrecuencia: 'diario', pauta: '1_dia',
      frecuenciaHoras: 24, stock: 30, proposito: 'Colesterol',
      indicacionToma: 'Antes de dormir', bloquesHorarios: ['noche'], horasSugeridas: ['21:00'],
      motivoOrden: 'Mayor eficacia en la síntesis nocturna', activo: true, esEjemploDemo: true, creadoEn: ahora
    }
  ];
  for (const ejemplo of ejemplos) {
    await motor.crearMedicamento(ejemplo);
  }
  await resincronizarAlarmasBD();
  registrarLog('FARMACO', 'RECETA_EJEMPLO_CARGADA', '3 medicamentos de demostración añadidos');
  notificarSyncEntrePestanas('demo');
  return ejemplos.length;
}

/**
 * Restaura paciente, medicamentos e historial en una transacción atómica desde cualquier .json compatible.
 */
export async function restaurarDatosBackup(datos, { notificarSync = true } = {}) {
  await obtenerMotorBD().restaurarTodo(datos);
  await resincronizarAlarmasBD();
  const ahoraIso = new Date().toISOString();
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(BACKUP_LAST_KEY, ahoraIso);
  }
  registrarLog('BD', 'BACKUP_RESTAURADO', 'Datos restaurados desde archivo .json');
  if (notificarSync) notificarSyncEntrePestanas('backup');
  return ahoraIso;
}

/**
 * Aplica los horarios e indicaciones importados sobre los medicamentos activos existentes.
 */
export async function aplicarPlanHorariosIA(coincidencias = []) {
  const motor = obtenerMotorBD();
  for (const item of coincidencias) {
    const cambios = {
      bloquesHorarios: item.bloquesHorarios,
      horasSugeridas: item.horasSugeridas,
      indicacionToma: item.indicacionToma,
      motivoOrden: item.motivoOrden
    };
    if (item.proposito) cambios.proposito = item.proposito;
    if (item.cantidadPorToma >= 1) cambios.cantidadPorToma = item.cantidadPorToma;
    await motor.actualizarMedicamento(item.id, cambios);
  }
  await resincronizarAlarmasBD();
  registrarLog('FARMACO', 'HORARIOS_IA_IMPORTADOS', `Horarios organizados en ${coincidencias.length} medicamentos`);
  notificarSyncEntrePestanas('plan_ia');
  return coincidencias.length;
}
