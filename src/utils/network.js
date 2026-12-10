import { useState, useEffect } from 'react';

export const BACKUP_LAST_KEY = 'pastillero_ultimo_backup';

/**
 * Hook reactivo para conocer si el navegador tiene conectividad actual.
 */
export function useEstadoRed() {
  const [estaOnline, setEstaOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );

  useEffect(() => {
    const marcarOnline = () => setEstaOnline(true);
    const marcarOffline = () => setEstaOnline(false);

    window.addEventListener('online', marcarOnline);
    window.addEventListener('offline', marcarOffline);
    return () => {
      window.removeEventListener('online', marcarOnline);
      window.removeEventListener('offline', marcarOffline);
    };
  }, []);

  return estaOnline;
}

/**
 * Calcula los días transcurridos desde la última copia de seguridad exportada.
 */
export function diasDesdeBackup(ultimoBackupIso, ahora = new Date()) {
  if (!ultimoBackupIso) return null;
  const fecha = new Date(ultimoBackupIso);
  if (isNaN(fecha.getTime())) return null;
  const diffMs = ahora.getTime() - fecha.getTime();
  return Math.max(0, Math.floor(diffMs / (24 * 60 * 60 * 1000)));
}

/**
 * Determina si conviene recordar al usuario exportar copia de seguridad (>=15 días o nunca hecha).
 */
export function necesitaRecordatorioBackup(medicamentosCount, ultimoBackupIso, ahora = new Date()) {
  if (!medicamentosCount || medicamentosCount <= 0) return false;
  const dias = diasDesdeBackup(ultimoBackupIso, ahora);
  return dias === null || dias >= 15;
}
