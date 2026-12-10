/**
 * Helpers compartidos para descarga local de archivos, portapapeles, ordenamiento y normalización clínica.
 */

import { exportarArchivoPlataforma } from '../platform/archivos.js';

const PROPOSITO_LEGADO = 'Tratamiento Médico';

/**
 * Exporta un contenido textual usando Filesystem + Share en móvil nativo o descarga Blob en web.
 */
export function descargarArchivoTexto(nombreArchivo, contenido, mimeType = 'text/plain;charset=utf-8') {
  return exportarArchivoPlataforma(nombreArchivo, contenido, mimeType);
}

/**
 * Copia texto al portapapeles usando la API moderna con respaldo clásico para navegadores móviles restrictivos.
 */
export async function copiarAlPortapapeles(texto) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Fallback abajo si el contexto bloquea clipboard API
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = texto;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return Boolean(ok);
  } catch {
    return false;
  }
}

/**
 * Limpia el propósito terapéutico ignorando el valor legado genérico "Tratamiento Médico".
 */
export function limpiarProposito(valor) {
  const texto = String(valor || '').trim();
  return texto && texto !== PROPOSITO_LEGADO ? texto : '';
}

/**
 * Ordena una colección de medicamentos alfabéticamente por nombre en español.
 */
export function ordenarPorNombre(lista = []) {
  return [...lista].sort((a, b) =>
    (a?.nombre || '').localeCompare(b?.nombre || '', 'es', { sensitivity: 'base' })
  );
}

/**
 * Convierte texto a minúsculas sin tildes ni espacios redundantes para búsqueda y deduplicación.
 */
export function normalizarTexto(texto) {
  if (!texto || typeof texto !== 'string') return '';
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}
