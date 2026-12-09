import React, { useState, useEffect, useMemo } from 'react';
import { Terminal, Download, Copy, Trash2, RefreshCw, Check } from 'lucide-react';
import {
  LOG_EVENT_NAME,
  obtenerLogs,
  limpiarLogs,
  descargarArchivoLogs,
  exportarTextoLogs,
  filtrarLogs,
  esModoLogDiscreto,
  cambiarModoLogDiscreto,
  registrarLog
} from '../../utils/logger';
import { useCopiarConConfirmacion } from '../../utils/uiHooks';
import { ConfirmDialog, SearchBarInput, SeccionDesplegable } from '../FeedbackUI';

const CATEGORIAS_FILTRO = [
  { id: 'TODOS', label: 'Todos' },
  { id: 'SEGURIDAD', label: 'Seguridad' },
  { id: 'FARMACO', label: 'Fármacos' },
  { id: 'TOMA', label: 'Tomas' },
  { id: 'STOCK', label: 'Stock' },
  { id: 'RED', label: 'Red' },
  { id: 'PWA', label: 'PWA' },
  { id: 'SISTEMA', label: 'Sistema' }
];

const ESTILOS_BADGE = {
  TOMA: 'bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-300',
  STOCK: 'bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-300',
  SEGURIDAD: 'bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-300',
  SOS: 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-300',
  FARMACO: 'bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-300',
  RED: 'bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-300',
  PWA: 'bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-300',
  BD: 'bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-300'
};

/**
 * Visor en vivo de diagnóstico y auditoría local con filtros y exportación (.txt).
 */
export default function LogsDiagnosticoCard() {
  const [logsLista, setLogsLista] = useState([]);
  const [categoriaFiltro, setCategoriaFiltro] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [copiadoLogs, copiarLogs] = useCopiarConConfirmacion(3000);
  const [confirmLimpiar, setConfirmLimpiar] = useState(false);
  const [modoDiscreto, setModoDiscreto] = useState(() => esModoLogDiscreto());

  const handleToggleDiscreto = (activo) => {
    setModoDiscreto(cambiarModoLogDiscreto(activo));
  };

  useEffect(() => {
    const actualizar = () => setLogsLista(obtenerLogs());
    actualizar();
    window.addEventListener(LOG_EVENT_NAME, actualizar);
    return () => window.removeEventListener(LOG_EVENT_NAME, actualizar);
  }, []);

  const handleCopiarLogs = async () => {
    registrarLog('SISTEMA', 'LOGS_COPIADOS', 'Registro copiado al portapapeles');
    await copiarLogs(exportarTextoLogs());
  };

  const ejecutarLimpiarLogs = () => {
    setConfirmLimpiar(false);
    limpiarLogs();
    setLogsLista(obtenerLogs());
  };

  const logsVisibles = useMemo(
    () => filtrarLogs(logsLista, categoriaFiltro, busqueda),
    [logsLista, categoriaFiltro, busqueda]
  );

  return (
    <SeccionDesplegable
      titulo="7. Diagnóstico y Logs"
      subtitulo="Auditoría en vivo del dispositivo"
      icono={Terminal}
      iconBgClass="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Registra en tiempo real ingresos, salidas, bloqueos, intentos de PIN, cambios médicos/contacto SOS, fármacos, red y actualizaciones PWA.
        </p>
        <button
          type="button"
          onClick={() => setLogsLista(obtenerLogs())}
          title="Refrescar logs"
          className="p-2 rounded-xl text-slate-400 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition shrink-0"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
        <span>Modo discreto (ocultar nombres de medicamentos)</span>
        <input
          type="checkbox"
          aria-label="Modo discreto en logs"
          checked={modoDiscreto}
          onChange={(e) => handleToggleDiscreto(e.target.checked)}
          className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onClick={descargarArchivoLogs}
          className="flex items-center justify-center gap-1.5 min-h-12 h-auto py-2.5 px-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs leading-tight shadow-md shadow-sky-600/20 transition active:scale-95"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Descargar .txt</span>
        </button>

        <button
          type="button"
          onClick={handleCopiarLogs}
          className="flex items-center justify-center gap-1.5 min-h-12 h-auto py-2.5 px-3 rounded-2xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-bold text-xs leading-tight transition active:scale-95"
        >
          {copiadoLogs ? <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
          <span>{copiadoLogs ? '¡Copiado!' : 'Copiar Registro'}</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmLimpiar(true)}
          className="flex items-center justify-center gap-1.5 min-h-12 h-auto py-2.5 px-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 font-bold text-xs leading-tight transition active:scale-95 border border-rose-200 dark:border-rose-900/50"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span>Limpiar Logs</span>
        </button>
      </div>

      <SearchBarInput
        value={busqueda}
        onChange={setBusqueda}
        placeholder="Filtrar eventos por acción o detalle..."
        ariaLabel="Filtrar logs"
      />

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {CATEGORIAS_FILTRO.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoriaFiltro(cat.id)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border transition ${
              categoriaFiltro === cat.id
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 rounded-2xl font-mono text-[11px] max-h-64 overflow-y-auto no-scrollbar space-y-1 border border-slate-300 dark:border-slate-800 shadow-inner">
        {logsVisibles.length === 0 ? (
          <div className="text-slate-500 text-center py-4 font-sans text-xs">
            {logsLista.length === 0
              ? 'Sin eventos registrados aún. Las acciones aparecerán aquí automáticamente.'
              : 'Ningún evento coincide con el filtro actual.'}
          </div>
        ) : (
          logsVisibles.map((l) => (
            <div key={l.id} className="leading-snug flex flex-col gap-0.5 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 p-1.5 rounded-lg border-b last:border-b-0 border-slate-200/70 dark:border-slate-800/70">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-slate-500 text-[10px]">{l.timestamp?.split(' ')[1] || l.timestamp}</span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                  ESTILOS_BADGE[l.categoria] || 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}>
                  [{l.categoria}]
                </span>
                <span className="text-sky-700 dark:text-sky-300 font-semibold break-words">{l.accion}</span>
              </div>
              {l.detalle && (
                <div className="text-slate-700 dark:text-slate-300 break-words pl-1">
                  {l.detalle}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <ConfirmDialog
        abierto={confirmLimpiar}
        titulo="Limpiar Logs de Diagnóstico"
        mensaje="¿Deseas vaciar el registro local de auditoría?"
        textoConfirmar="Sí, limpiar"
        peligroso
        onConfirmar={ejecutarLimpiarLogs}
        onCancelar={() => setConfirmLimpiar(false)}
      />
    </SeccionDesplegable>
  );
}
