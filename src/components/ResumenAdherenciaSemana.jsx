import React from 'react';

/**
 * Tira visual semanal interactiva ordenada de Lunes a Domingo con adherencia diaria.
 */
export default function ResumenAdherenciaSemana({
  resumenSemana = [],
  diaSeleccionado = null,
  onSeleccionarDia = null
}) {
  if (resumenSemana.length === 0) return null;

  return (
    <section className="bg-white dark:bg-slate-800 rounded-3xl p-4 border border-slate-300 dark:border-slate-700 shadow-sm space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Semana actual (Lun - Dom)
        </span>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Toca un día para ver
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {resumenSemana.map(dia => {
          const completo = !dia.esFuturo && dia.esperadas > 0 && dia.tomadas >= dia.esperadas;
          const parcial = !dia.esFuturo && dia.tomadas > 0 && dia.tomadas < dia.esperadas;
          const sinCompletarPasado = !dia.esFuturo && !dia.esHoy && dia.esperadas > 0 && dia.tomadas < dia.esperadas;
          const seleccionado = diaSeleccionado === dia.clave;
          const bordeEstado = dia.esHoy
            ? 'border-2 border-sky-500 bg-sky-50/80 dark:bg-sky-950/40'
            : completo
              ? 'border-2 border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35'
              : sinCompletarPasado
                ? 'border-2 border-rose-500 bg-rose-50/70 dark:bg-rose-950/30'
                : 'border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/40';
          return (
            <button
              key={dia.clave}
              type="button"
              disabled={dia.esFuturo}
              aria-pressed={seleccionado}
              onClick={() => onSeleccionarDia?.(dia.clave)}
              className={`min-w-0 flex flex-col items-center py-2 px-0.5 rounded-2xl transition active:scale-95 disabled:opacity-60 disabled:cursor-default ${bordeEstado} ${
                seleccionado ? 'ring-2 ring-offset-1 ring-sky-400 dark:ring-offset-slate-900' : ''
              }`}
            >
              <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 leading-none">
                {dia.letra}
              </span>
              <span className={`text-xs font-black mt-0.5 ${
                seleccionado ? 'text-emerald-700 dark:text-emerald-300' : dia.esHoy ? 'text-sky-600 dark:text-sky-300' : 'text-slate-700 dark:text-slate-200'
              }`}>
                {dia.diaMes}
              </span>
              <div
                className={`w-7 h-7 mt-1 rounded-full flex items-center justify-center text-[11px] font-black ${
                  completo
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : parcial
                    ? 'bg-amber-400 text-slate-950'
                    : dia.esFuturo || dia.esperadas === 0
                    ? 'bg-slate-200/70 dark:bg-slate-700/60 text-slate-400 dark:text-slate-500'
                    : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400'
                }`}
              >
                {dia.esFuturo ? '·' : completo ? '✓' : dia.tomadas}
              </div>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {dia.esFuturo ? '—' : dia.esperadas > 0 ? `${dia.tomadas}/${dia.esperadas}` : dia.tomadas > 0 ? `${dia.tomadas}` : '—'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
