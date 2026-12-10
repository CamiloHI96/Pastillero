import { useEffect, useRef, useState } from 'react';
import { leerArchivoBackupJson, validarEstructuraBackup } from '../db/operaciones';
import { copiarAlPortapapeles } from './archivoUtils';
import { descifrarBackupConClave } from './seguridadCrypto';

/**
 * Hook compartido para avisos temporales con limpieza automática al desmontar el componente.
 */
export function useAvisoTemporal(duracionMs = 4000) {
  const [aviso, setAviso] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const mostrarAviso = (tipo, mensaje) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setAviso(mensaje ? { tipo, mensaje } : null);
    if (mensaje && duracionMs > 0) {
      timerRef.current = setTimeout(() => setAviso(null), duracionMs);
    }
  };

  return [aviso, mostrarAviso, () => mostrarAviso(null, '')];
}

/**
 * Hook compartido para copiar texto al portapapeles con confirmación visual temporal y limpieza automática.
 */
export function useCopiarConConfirmacion(duracionMs = 2500) {
  const [copiado, setCopiado] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const copiar = async (texto) => {
    const ok = await copiarAlPortapapeles(texto);
    if (ok) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setCopiado(true);
      timerRef.current = setTimeout(() => setCopiado(false), duracionMs);
    }
    return ok;
  };

  return [copiado, copiar];
}

/**
 * Hook compartido para leer y descifrar copias de seguridad .json (planas o protegidas AES-256).
 */
export function useImportadorBackup({ onDatosListos, onError }) {
  const [archivoCifradoPendiente, setArchivoCifradoPendiente] = useState(null);
  const [errorClaveImport, setErrorClaveImport] = useState('');

  const seleccionarArchivo = async (archivo) => {
    if (!archivo) return;
    try {
      const resultado = await leerArchivoBackupJson(archivo);
      if (resultado?._cifrado) {
        setErrorClaveImport('');
        setArchivoCifradoPendiente(resultado.raw);
      } else {
        await onDatosListos(resultado);
      }
    } catch (error) {
      onError?.(error);
    }
  };

  const descifrarArchivo = async (clave) => {
    if (!archivoCifradoPendiente) return;
    setErrorClaveImport('');
    try {
      const plano = await descifrarBackupConClave(archivoCifradoPendiente, clave);
      const datos = validarEstructuraBackup(plano);
      setArchivoCifradoPendiente(null);
      await onDatosListos(datos);
    } catch (err) {
      setErrorClaveImport(err.message || 'Contraseña incorrecta.');
    }
  };

  const cancelarDescifrado = () => {
    setArchivoCifradoPendiente(null);
    setErrorClaveImport('');
  };

  return {
    archivoCifradoPendiente,
    errorClaveImport,
    seleccionarArchivo,
    descifrarArchivo,
    cancelarDescifrado
  };
}
