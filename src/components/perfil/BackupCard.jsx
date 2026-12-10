import React, { useState, useRef } from 'react';
import { HardDrive, Download, Upload, AlertTriangle, Lock } from 'lucide-react';
import { generarPaqueteBackup, restaurarDatosBackup, depurarHistorialAntiguo, sincronizarMarcaPinEnBD } from '../../db/operaciones';
import { registrarLog } from '../../utils/logger';
import { descargarArchivoTexto } from '../../utils/archivoUtils';
import { formatearFechaLocalISO } from '../../utils/timeUtils';
import { cifrarBackupConClave, tienePinConfigurado } from '../../utils/seguridadCrypto';
import { BACKUP_LAST_KEY, diasDesdeBackup, necesitaRecordatorioBackup } from '../../utils/network';
import { useAvisoTemporal, useImportadorBackup } from '../../utils/uiHooks';
import { ConfirmDialog, AlertBanner, SeccionDesplegable, PromptClaveBackupDialog } from '../FeedbackUI';

/**
 * Tarjeta de respaldo local (.json) con cifrado opcional AES-GCM-256 por contraseña.
 */
export default function BackupCard({ persistente, medicamentosCount = 0, onRecargarDatos }) {
  const [avisoBackup, mostrarAviso] = useAvisoTemporal(4000);
  const [protegerConClave, setProtegerConClave] = useState(false);
  const [claveExport, setClaveExport] = useState('');
  const [backupPendiente, setBackupPendiente] = useState(null);
  const [ultimoBackup, setUltimoBackup] = useState(() =>
    typeof localStorage !== 'undefined' ? localStorage.getItem(BACKUP_LAST_KEY) : null
  );
  const fileInputRef = useRef(null);

  const evaluarFuerzaClave = (clave) => {
    if (!clave) return null;
    if (clave.length < 8) return { texto: 'Muy corta (mínimo 8 caracteres)', color: 'text-rose-600 dark:text-rose-400' };
    const tieneNumeroOMayus = /\d/.test(clave) && /[A-ZÁÉÍÓÚÑ]/.test(clave);
    if (clave.length >= 12 && tieneNumeroOMayus) return { texto: 'Contraseña fuerte', color: 'text-emerald-600 dark:text-emerald-400' };
    return { texto: 'Contraseña aceptable', color: 'text-amber-600 dark:text-amber-400' };
  };
  const fuerzaClave = evaluarFuerzaClave(claveExport);

  const handleExportarBackup = async () => {
    try {
      const backupPlano = await generarPaqueteBackup();
      const medicamentosData = backupPlano.datos.medicamentos;

      let objetoSalida = backupPlano;
      let sufijo = '';
      if (protegerConClave) {
        if (claveExport.length < 8) {
          mostrarAviso('error', 'Usa una contraseña de al menos 8 caracteres para cifrar la copia con AES-256.');
          return;
        }
        objetoSalida = await cifrarBackupConClave(backupPlano, claveExport);
        sufijo = '_Cifrado';
      }

      const nombre = `Pastillero_Backup${sufijo}_${formatearFechaLocalISO()}.json`;
      descargarArchivoTexto(nombre, JSON.stringify(objetoSalida, null, 2), 'application/json');

      const ahoraIso = new Date().toISOString();
      localStorage.setItem(BACKUP_LAST_KEY, ahoraIso);
      setUltimoBackup(ahoraIso);
      setClaveExport('');
      registrarLog(
        'BD',
        protegerConClave ? 'BACKUP_CIFRADO_EXPORTADO' : 'BACKUP_EXPORTADO',
        `Exportación ${protegerConClave ? 'AES-256 ' : ''}exitosa (${medicamentosData.length} med)`
      );
      mostrarAviso('ok', protegerConClave ? 'Copia cifrada descargada exitosamente.' : 'Copia de seguridad descargada exitosamente.');
    } catch (err) {
      console.error('[Pastillero] Error al exportar backup:', err);
      mostrarAviso('error', err.message || 'No se pudo generar la copia de seguridad.');
    }
  };

  const {
    archivoCifradoPendiente,
    errorClaveImport,
    seleccionarArchivo,
    descifrarArchivo,
    cancelarDescifrado
  } = useImportadorBackup({
    onDatosListos: (datos) => setBackupPendiente(datos),
    onError: (error) => mostrarAviso('error', error.message || 'Archivo de respaldo inválido.')
  });

  const handleArchivoSeleccionado = async (e) => {
    await seleccionarArchivo(e.target.files?.[0]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const confirmarRestauracion = async () => {
    if (!backupPendiente) return;
    const datos = backupPendiente;
    setBackupPendiente(null);

    try {
      const ahoraIso = await restaurarDatosBackup(datos);
      await sincronizarMarcaPinEnBD(tienePinConfigurado());
      setUltimoBackup(ahoraIso);
      mostrarAviso('ok', 'Datos restaurados exitosamente desde la copia.');
      onRecargarDatos();
    } catch (error) {
      console.error('[Pastillero] Error al importar backup:', error);
      mostrarAviso('error', `Error al restaurar: ${error.message}`);
    }
  };

  return (
    <SeccionDesplegable
      titulo="4. Copia de Seguridad"
      subtitulo="Tus datos nunca salen de tu teléfono"
      icono={HardDrive}
      iconBgClass="bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400"
    >
      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-300 leading-relaxed">
        Tus tratamientos y fichas se guardan exclusivamente en este dispositivo. Exporta una copia (opcionalmente cifrada con contraseña) para respaldar o cambiar de teléfono.
      </p>

      {necesitaRecordatorioBackup(medicamentosCount, ultimoBackup) && (
        <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {diasDesdeBackup(ultimoBackup) === null
              ? `Tienes ${medicamentosCount} medicamentos sin respaldo externo aún.`
              : `Han pasado ${diasDesdeBackup(ultimoBackup)} días desde tu última copia de seguridad.`}
          </span>
        </div>
      )}

      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
            <Lock className="w-4 h-4 text-purple-600 shrink-0" />
            <span>Proteger copia con contraseña (AES-256)</span>
          </span>
          <input
            type="checkbox"
            checked={protegerConClave}
            onChange={(e) => setProtegerConClave(e.target.checked)}
            className="w-5 h-5 accent-purple-600 rounded cursor-pointer"
          />
        </label>
        {protegerConClave && (
          <div className="space-y-1.5">
            <input
              type="password"
              placeholder="Contraseña de respaldo (mín. 8 caracteres)"
              value={claveExport}
              onChange={(e) => setClaveExport(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-purple-500"
            />
            {fuerzaClave && (
              <span className={`block text-[11px] font-bold px-1 ${fuerzaClave.color}`}>
                {fuerzaClave.texto}
              </span>
            )}
          </div>
        )}
      </div>

      <AlertBanner tipo={avisoBackup?.tipo} mensaje={avisoBackup?.mensaje} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <button
          onClick={handleExportarBackup}
          className="flex items-center justify-center gap-2 min-h-12 h-auto py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 font-bold text-xs leading-tight transition active:scale-95"
        >
          <Download className="w-4 h-4 text-sky-600 shrink-0" />
          <span>{protegerConClave ? 'Exportar Cifrada (.json)' : 'Exportar Copia (.json)'}</span>
        </button>

        <label className="flex items-center justify-center gap-2 min-h-12 h-auto py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 font-bold text-xs leading-tight transition active:scale-95 cursor-pointer">
          <Upload className="w-4 h-4 text-purple-600 shrink-0" />
          <span>Restaurar Copia</span>
          <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleArchivoSeleccionado} className="hidden" />
        </label>
      </div>

      <div className="text-[11px] text-slate-400 pt-2 flex items-center justify-between gap-2 flex-wrap">
        <span>Persistencia en disco: <strong className="text-slate-600 dark:text-slate-300">{persistente ? 'Persistente offline' : 'Estándar'}</strong></span>
        <button
          type="button"
          onClick={async () => {
            const borrados = await depurarHistorialAntiguo(12);
            if (borrados > 0) {
              mostrarAviso('ok', `Se limpiaron ${borrados} registros de historial mayores a 12 meses.`);
              onRecargarDatos();
            } else {
              mostrarAviso('info', 'No hay registros mayores a 12 meses para depurar.');
            }
          }}
          className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
        >
          Depurar historial &gt; 1 año
        </button>
      </div>

      <PromptClaveBackupDialog
        abierto={Boolean(archivoCifradoPendiente)}
        error={errorClaveImport}
        onDescifrar={descifrarArchivo}
        onCancelar={cancelarDescifrado}
      />

      <ConfirmDialog
        abierto={Boolean(backupPendiente)}
        titulo="Restaurar Copia de Seguridad"
        mensaje={`Se cargarán ${backupPendiente?.medicamentos?.length || 0} medicamentos y se reemplazarán los datos actuales de este dispositivo.`}
        textoConfirmar="Sí, restaurar"
        onConfirmar={confirmarRestauracion}
        onCancelar={() => setBackupPendiente(null)}
      />
    </SeccionDesplegable>
  );
}
