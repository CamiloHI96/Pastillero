import React from 'react';
import { calcularTomasDelDia, formatearFechaES } from '../utils/timeUtils';

export function SelectorProximosDias({ hoy, activos, diaOffset, onSeleccionarDia }) {
  if (!activos || activos.length === 0) return null;

  const diasProximos = Array.from({ length: 7 }, (_, i) => {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i, 12, 0, 0);
    const tieneTomas = activos.some(med => calcularTomasDelDia(med, fecha).length > 0);
    return {
      offset: i,
      etiqueta: i === 0 ? 'Hoy' : formatearFechaES(fecha, { weekday: 'short' }).replace('.', ''),
      diaNum: fecha.getDate(),
      tieneTomas
    };
  });

  return (
    <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="tablist" aria-label="Próximos 7 días">
      {diasProximos.map(d => {
        const seleccionado = diaOffset === d.offset;
        return (
          <button
            key={d.offset}
            type="button"
            role="tab"
            aria-selected={seleccionado}
            onClick={() => onSeleccionarDia(d.offset)}
            className={`py-2 px-0.5 sm:px-1 min-w-0 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-0.5 ${
              seleccionado
                ? 'bg-sky-600 text-white border-sky-600 shadow-md'
                : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <span className="text-[9px] min-[380px]:text-[10px] font-bold uppercase tracking-tight capitalize leading-none truncate max-w-full">{d.etiqueta}</span>
            <span className="text-sm font-black leading-none">{d.diaNum}</span>
            <span className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
              d.tieneTomas ? (seleccionado ? 'bg-white' : 'bg-sky-500') : 'bg-transparent'
            }`} />
          </button>
        );
      })}
    </div>
  );
}

export function ListaNoTocanEnDia({ noTocanEnDia, esHoy }) {
  if (!noTocanEnDia || noTocanEnDia.length === 0) return null;

  return (
    <div className="bg-white dark:bg-slate-800/80 rounded-3xl p-4 sm:p-5 border border-slate-300 dark:border-slate-700 space-y-3">
      <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
        No corresponden {esHoy ? 'hoy' : 'este día'} ({noTocanEnDia.length})
      </h4>
      <div className="space-y-2">
        {noTocanEnDia.map(({ med, proxima }) => (
          <div key={med.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words min-w-0">
              {med.nombre}
            </span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 shrink-0">
              {proxima
                ? `Próxima: ${formatearFechaES(proxima, { weekday: 'short', day: 'numeric', month: 'short' })}`
                : 'Tratamiento finalizado'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
