import React from 'react';

/**
 * Tira visual semanal ordenada de Lunes a Domingo con adherencia diaria.
 */
export default function ResumenAdherenciaSemana({ resumenSemana = [] }) {
  if (resumenSemana.length === 0) return null;

  return (
    <section className="bg-white dark:bg-slate-800 rounded-3xl p-4 border border-slate-300 dark:border-slate-700 shadow-sm space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Semana actual (Lun - Dom)
        </span>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Tomas completadas
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {resumenSemana.map(dia => {
          const completo = !dia.esFuturo && dia.esperadas > 0 && dia.tomadas >= dia.esperadas;
          const parcial = !dia.esFuturo && dia.tomadas > 0 && dia.tomadas < dia.esperadas;
          return (
            <div
              key={dia.clave}
              className={`flex flex-col items-center py-2 px-0.5 rounded-2xl border transition ${
                dia.esHoy
                  ? 'border-sky-500 bg-sky-50/80 dark:bg-sky-950/40'
                  : 'border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/40'
              }`}
            >
              <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 leading-none">
                {dia.letra}
              </span>
              <span className={`text-xs font-black mt-0.5 ${dia.esHoy ? 'text-sky-600 dark:text-sky-300' : 'text-slate-700 dark:text-slate-200'}`}>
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
            </div>
          );
        })}
      </div>
    </section>
  );
}
