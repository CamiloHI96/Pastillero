import React from 'react';
import { Minus, Plus, Clock } from 'lucide-react';
import FrecuenciaHorarioSelector from './FrecuenciaHorarioSelector';

/**
 * Página 2 del formulario de medicamento: frecuencia, unidades por toma, duración y resumen.
 */
export default function MedicamentoPaso2({
  nombre,
  dosis,
  stock,
  tipoFrecuencia,
  onCambiarTipoFrecuencia,
  pauta,
  onCambiarPauta,
  diasSemana,
  onToggleDiaSemana,
  fechaInicioCiclo,
  onCambiarFechaInicioCiclo,
  diaMes,
  onCambiarDiaMes,
  horasSugeridas = [],
  onCambiarHoraSugerida,
  cantidadPorToma,
  onChangeCantidadPorToma,
  cantNum,
  totalDiarioEstimado,
  esTemporal,
  onChangeEsTemporal,
  duracionDias,
  onChangeDuracionDias,
  fechaFinVista,
  resumenFrecuencia
}) {
  return (
    <div className="space-y-4">
      <FrecuenciaHorarioSelector
        tipoFrecuencia={tipoFrecuencia}
        onCambiarTipoFrecuencia={onCambiarTipoFrecuencia}
        pauta={pauta}
        onCambiarPauta={onCambiarPauta}
        diasSemana={diasSemana}
        onToggleDiaSemana={onToggleDiaSemana}
        fechaInicioCiclo={fechaInicioCiclo}
        onCambiarFechaInicioCiclo={onCambiarFechaInicioCiclo}
        diaMes={diaMes}
        onCambiarDiaMes={onCambiarDiaMes}
      />

      {Array.isArray(horasSugeridas) && horasSugeridas.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-sky-900 dark:text-sky-200">
            <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Horarios de alarma automática</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {horasSugeridas.map((hora, idx) => (
              <label key={idx} className="space-y-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                <span>{horasSugeridas.length > 1 ? `Toma ${idx + 1}` : 'Hora diaria'}</span>
                <input
                  type="time"
                  value={hora || '08:00'}
                  onChange={(e) => onCambiarHoraSugerida?.(idx, e.target.value)}
                  className="w-full h-11 px-2.5 rounded-xl border border-sky-200 dark:border-sky-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
                />
              </label>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            Si no confirmas la toma, recibirás un recordatorio adicional 30 min después.
          </p>
        </div>
      )}

      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 space-y-2.5">
        <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
          ¿Cuántas unidades tomas cada vez?
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeCantidadPorToma(String(Math.max(1, cantNum - 1)))}
            aria-label="Disminuir cantidad por toma"
            className="w-12 h-12 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 font-black active:scale-95 shrink-0"
          >
            <Minus className="w-5 h-5" />
          </button>
          <input
            type="number"
            min="1"
            max="20"
            aria-label="Cantidad por toma"
            value={cantidadPorToma}
            onChange={(e) => onChangeCantidadPorToma(e.target.value)}
            className="flex-1 min-w-0 h-12 px-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-black text-lg text-center outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="button"
            onClick={() => onChangeCantidadPorToma(String(Math.min(20, cantNum + 1)))}
            aria-label="Aumentar cantidad por toma"
            className="w-12 h-12 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 font-black active:scale-95 shrink-0"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Se descontarán <strong>{cantNum}</strong> {cantNum === 1 ? 'unidad' : 'unidades'} por toma
          {totalDiarioEstimado ? ` (${totalDiarioEstimado} al día).` : '.'}
        </p>
      </div>

      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 space-y-3">
        <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
          Duración del tratamiento
        </span>
        <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeEsTemporal(false)}
            className={`min-h-11 h-auto py-2 px-2.5 rounded-xl text-xs font-bold leading-tight border transition-all ${
              !esTemporal
                ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            Continuo
          </button>
          <button
            type="button"
            onClick={() => onChangeEsTemporal(true)}
            className={`min-h-11 h-auto py-2 px-2.5 rounded-xl text-xs font-bold leading-tight border transition-all ${
              esTemporal
                ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            Temporal (por días)
          </button>
        </div>
        {esTemporal && (
          <div className="flex items-center gap-3 pt-1">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex-shrink-0">Días:</label>
            <input
              type="number"
              min="1"
              max="365"
              value={duracionDias}
              onChange={(e) => onChangeDuracionDias(e.target.value)}
              className="w-24 h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-sm text-center outline-none focus:ring-2 focus:ring-sky-500"
            />
            <span className="text-[11px] font-bold text-sky-700 dark:text-sky-400">
              Termina el {fechaFinVista}
            </span>
          </div>
        )}
      </div>

      <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-1 text-xs">
        <span className="font-black uppercase tracking-wider text-sky-800 dark:text-sky-300 block">Resumen</span>
        <div className="text-sm font-black text-slate-900 dark:text-white">
          {nombre} {dosis ? `(${dosis})` : ''}
        </div>
        <div className="text-sky-700 dark:text-sky-400 font-bold">{resumenFrecuencia}</div>
        <div className="text-slate-500">En caja: {Math.max(0, parseInt(stock, 10) || 0)} unidades</div>
      </div>
    </div>
  );
}
