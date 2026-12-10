/**
 * Puente único para exportar/compartir archivos (.json, .txt) y abrir enlaces externos en Android/iOS/Web.
 */
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Browser } from '@capacitor/browser';
import { esPlataformaNativa } from './entorno.js';

/**
 * Guarda y comparte un archivo de texto en móvil nativo (Filesystem + Share)
 * o descarga vía Blob URL en navegador.
 */
export async function exportarArchivoPlataforma(
  nombreArchivo,
  contenido,
  mimeType = 'text/plain;charset=utf-8'
) {
  const nombreSeguro = String(nombreArchivo || 'archivo.txt').replace(/[^\w.\-]/g, '_');

  if (esPlataformaNativa()) {
    const res = await Filesystem.writeFile({
      path: nombreSeguro,
      data: String(contenido || ''),
      directory: Directory.Cache,
      encoding: Encoding.UTF8
    });
    await Share.share({
      title: nombreSeguro,
      url: res.uri,
      dialogTitle: `Guardar o compartir ${nombreSeguro}`
    });
    return true;
  }

  if (typeof document === 'undefined') return false;
  const blob = new Blob([contenido], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreSeguro;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * Abre una URL HTTP/HTTPS externa usando navegador del sistema en móvil nativo o pestaña nueva en web.
 */
export async function abrirEnlaceExternoPlataforma(url) {
  const destino = String(url || '').trim();
  if (!/^https?:\/\//i.test(destino)) {
    throw new Error('Solo se pueden abrir enlaces HTTP o HTTPS seguros.');
  }
  if (esPlataformaNativa()) {
    await Browser.open({ url: destino });
    return;
  }
  if (typeof window !== 'undefined') {
    window.open(destino, '_blank', 'noopener,noreferrer');
  }
}
