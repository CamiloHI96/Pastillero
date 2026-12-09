import React from 'react';
import { Calendar, CheckCircle2, RotateCcw, ChevronDown, ChevronUp, BarChart2 } from 'lucide-react';
import { formatearFechaHora } from '../utils/timeUtils';

/**
 * Tarjeta diaria colapsable del historial con encabezado semántico <button> accesible por teclado.
 */
const TarjetaDiaHistorial = React.memo(function TarjetaDiaHistorial({
  fechaClave,
  etiqueta,
  itemsDelDia,
  colapsado,
  onToggleDia,
  onDeshacerToma
}) {
  const totalDia = itemsDelDia.length;
  const tomadasDia = itemsDelDia.filter(i => i.estado === 'tomado').length;
  const porcentajeDia = totalDia > 0 ? Math.round((tomadasDia / totalDia) * 100) : 100;

  return (
    <div className="bg-white dark:bg-slate-800/90 rounded-3xl border border-slate-300 dark:border-slate-700 overflow-hidden shadow-sm">
      <button
        type="button"
        aria-expanded={!colapsado}
        onClick={() => onToggleDia(fechaClave)}
        className={`w-full text-left p-4 flex items-center justify-between gap-2 select-none border-b transition ${
          etiqueta.esHoy
            ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-100 dark:border-sky-900/50'
            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
            etiqueta.esHoy ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
          }`}>
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white capitalize leading-tight break-words">
              {etiqueta.titulo}
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              {etiqueta.subtitulo} · {tomadasDia}/{totalDia} tomas
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className={`text-xs font-black px-2.5 py-1 rounded-xl flex items-center gap-1 ${
            porcentajeDia >= 90 ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
          }`}>
            <BarChart2 className="w-3.5 h-3.5" />
            <span>{porcentajeDia}%</span>
          </span>
          {colapsado ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronUp className="w-5 h-5 text-slate-400" />}
        </div>
      </button>

      {!colapsado && (
        <div className="p-3 space-y-2 divide-y divide-slate-100 dark:divide-slate-700/50">
          {itemsDelDia.map((item) => {
            const cant = Math.max(1, Number(item.cantidadDescontada) || 1);
            return (
              <div key={item.id} className="pt-2.5 first:pt-0 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 mt-0.5 rounded-xl flex items-center justify-center flex-shrink-0 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug break-words">
                      {item.medicamentoNombre}
                    </h4>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{formatearFechaHora(item.horaTomada)}</span>
                      <span>·</span>
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {cant} {cant === 1 ? 'ud' : 'uds'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                    {item.estado === 'tomado' ? 'Tomado' : 'Registrado'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeshacerToma(item)}
                    aria-label={`Deshacer toma de ${item.medicamentoNombre}`}
                    title={`Deshacer toma y devolver +${cant} al stock`}
                    className="min-w-9 min-h-9 p-1.5 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export default TarjetaDiaHistorial;
