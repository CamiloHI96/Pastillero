/**
 * Sistema de Registro y Diagnóstico Local (Logging 100% Offline).
 * Registra eventos de sesión, seguridad, fármacos, tomas, inventario, red y PWA.
 */
import { formatearFechaLocalISO } from './timeUtils.js';
import { descargarArchivoTexto } from './archivoUtils.js';

export const LOG_STORAGE_KEY = 'pastillero_diagnostic_logs';
export const LOG_EVENT_NAME = 'pastillero:log';
export const LOG_DISCRETO_KEY = 'pastillero_logs_discretos';
const MAX_LOGS = 300;
const CATEGORIAS_SENSIBLES = new Set(['TOMA', 'STOCK', 'FARMACO']);

export function esModoLogDiscreto(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  return Boolean(storage && storage.getItem(LOG_DISCRETO_KEY) === 'true');
}

export function cambiarModoLogDiscreto(activo, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false;
  if (activo) storage.setItem(LOG_DISCRETO_KEY, 'true');
  else storage.removeItem(LOG_DISCRETO_KEY);
  return Boolean(activo);
}

/**
 * Registra un evento en localStorage y notifica en tiempo real a los visores activos.
 */
export function registrarLog(categoria, accion, detalle = '') {
  const ahora = new Date();
  const fechaHoraStr = ahora.toLocaleString('es', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  const cat = String(categoria || 'SISTEMA').toUpperCase();
  const detalleCrudo = typeof detalle === 'object' ? JSON.stringify(detalle) : String(detalle || '');
  const detalleSeguro = esModoLogDiscreto() && CATEGORIAS_SENSIBLES.has(cat) && detalleCrudo
    ? '[Oculto por modo discreto]'
    : detalleCrudo;

  const entrada = {
    id: `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: fechaHoraStr,
    iso: ahora.toISOString(),
    categoria: cat,
    accion,
    detalle: detalleSeguro
  };

  if (typeof localStorage !== 'undefined') {
    try {
      const logsPrevios = JSON.parse(localStorage.getItem(LOG_STORAGE_KEY) || '[]');
      const nuevosLogs = [entrada, ...logsPrevios].slice(0, MAX_LOGS);
      localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(nuevosLogs));
    } catch (err) {
      console.warn('[Pastillero Logger] Error guardando log:', err);
    }
  }

  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(LOG_EVENT_NAME, { detail: entrada }));
  }

  console.info(`[Pastillero LOG ${entrada.categoria}] ${entrada.accion}: ${entrada.detalle}`);
  return entrada;
}

/**
 * Compara dos objetos campo a campo y devuelve una lista legible de cambios (sin exponer secretos).
 */
export function describirCambiosObjeto(anterior = {}, nuevo = {}, etiquetas = {}) {
  const cambios = [];
  for (const [clave, etiqueta] of Object.entries(etiquetas)) {
    const valAnt = String(anterior?.[clave] ?? '').trim();
    const valNue = String(nuevo?.[clave] ?? '').trim();
    if (valAnt !== valNue) {
      cambios.push(`${etiqueta}: "${valAnt || 'vacío'}" → "${valNue || 'vacío'}"`);
    }
  }
  return cambios.join(' · ');
}

/**
 * Filtra logs por categoría o texto libre sin distinguir mayúsculas.
 */
export function filtrarLogs(logs = [], categoriaFiltro = 'TODOS', busqueda = '') {
  const cat = String(categoriaFiltro || 'TODOS').toUpperCase();
  const term = String(busqueda || '').toLowerCase().trim();
  return logs.filter((l) => {
    if (cat !== 'TODOS' && l.categoria !== cat) return false;
    if (!term) return true;
    return (
      String(l.accion || '').toLowerCase().includes(term) ||
      String(l.detalle || '').toLowerCase().includes(term) ||
      String(l.categoria || '').toLowerCase().includes(term)
    );
  });
}

export function obtenerLogs() {
  if (typeof localStorage === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(LOG_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function limpiarLogs() {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LOG_STORAGE_KEY);
  }
  registrarLog('SISTEMA', 'LOGS_LIMPIADOS', 'Registro de diagnóstico reiniciado manualmente.');
}

function obtenerResumenEntorno() {
  if (typeof window === 'undefined') return 'Entorno: CLI/Test';
  const esPwa = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator?.standalone;
  const red = navigator.onLine !== false ? 'Online' : 'Offline';
  const pantalla = `${window.innerWidth}x${window.innerHeight}`;
  return `Modo: ${esPwa ? 'PWA Instalada' : 'Navegador'} · Red: ${red} · Pantalla: ${pantalla}`;
}

export function exportarTextoLogs() {
  const logs = obtenerLogs();
  const lineas = [
    '=============================================================',
    '  PASTILLERO PWA - REGISTRO DE DIAGNÓSTICO Y AUDITORÍA LOCAL',
    `  Generado: ${new Date().toLocaleString('es')}`,
    `  ${obtenerResumenEntorno()}`,
    `  Total Eventos Registrados: ${logs.length} (máx. ${MAX_LOGS})`,
    '=============================================================\n'
  ];

  logs.forEach((l) => {
    lineas.push(`[${l.timestamp}] [${l.categoria}] ${l.accion}${l.detalle ? ` -> ${l.detalle}` : ''}`);
  });

  return lineas.join('\n');
}

export function descargarArchivoLogs() {
  registrarLog('SISTEMA', 'LOGS_DESCARGADOS', 'Archivo .txt de diagnóstico exportado');
  descargarArchivoTexto(`Pastillero_Log_${formatearFechaLocalISO()}.txt`, exportarTextoLogs(), 'text/plain;charset=utf-8');
}
