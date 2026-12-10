import React, { useState } from 'react';
import { Calendar, CheckCircle2, RotateCcw, ChevronDown, ChevronUp, BarChart2, AlertCircle, Ban } from 'lucide-react';
import { formatearFechaHora } from '../utils/timeUtils';
import { esEstadoNoTomado, obtenerMotivoNoTomado } from '../utils/adherenciaUtils';
import { formatearHora12h } from '../utils/horariosPlan';
import { PanelColapsable } from './FeedbackUI';

const MOTIVOS_NO_TOMADO_HISTORIAL = ['Suspendida', 'Sin stock', 'No la tomé'];

/**
 * Tarjeta diaria colapsable del historial con encabezado semántico <button> accesible por teclado.
 */
const TarjetaDiaHistorial = React.memo(function TarjetaDiaHistorial({
  fechaClave,
  etiqueta,
  itemsDelDia = [],
  faltantesDia = [],
  colapsado,
  procesandoFaltante = '',
  onToggleDia,
  onDeshacerToma,
  onConfirmarFaltante,
  onMarcarNoTomadoFaltante
}) {
  const [eligiendoMotivoKey, setEligiendoMotivoKey] = useState('');
  const tomadasDia = itemsDelDia.filter(i => i.estado === 'tomado').length;
  const totalEsperadoDia = Math.max(itemsDelDia.length, tomadasDia + faltantesDia.length);
  const porcentajeDia = totalEsperadoDia > 0 ? Math.round((tomadasDia / totalEsperadoDia) * 100) : 100;

  return (
    <div className="card-enter bg-white dark:bg-slate-800/90 rounded-3xl border border-slate-300 dark:border-slate-700 overflow-hidden shadow-sm">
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
              {etiqueta.subtitulo} · {tomadasDia}/{totalEsperadoDia} tomas
              {faltantesDia.length > 0 ? ` · ${faltantesDia.length} sin confirmar` : ''}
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

      <PanelColapsable abierto={!colapsado} className="p-3 space-y-2 divide-y divide-slate-100 dark:divide-slate-700/50">
          {itemsDelDia.map((item) => {
            const noTomada = esEstadoNoTomado(item.estado);
            const motivo = obtenerMotivoNoTomado(item.estado);
            const cant = Math.max(1, Number(item.cantidadDescontada) || 1);
            return (
              <div key={item.id} className="pt-2.5 first:pt-0 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className={`w-8 h-8 mt-0.5 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    noTomada
                      ? 'bg-slate-100 dark:bg-slate-700/80 text-amber-600 dark:text-amber-300'
                      : 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300'
                  }`}>
                    {noTomada ? <Ban className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug break-words">
                      {item.medicamentoNombre}
                    </h4>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{formatearFechaHora(item.horaTomada)}</span>
                      <span>·</span>
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {noTomada ? (motivo || 'No tomada') : `${cant} ${cant === 1 ? 'ud' : 'uds'}`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    noTomada
                      ? 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                  }`}>
                    {noTomada ? 'No tomada' : item.estado === 'tomado' ? 'Tomado' : 'Registrado'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeshacerToma(item)}
                    aria-label={`Deshacer registro de ${item.medicamentoNombre}`}
                    title={noTomada ? 'Deshacer y volver a pendiente' : `Deshacer toma y devolver +${cant} al stock`}
                    className="min-w-9 min-h-9 p-1.5 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {itemsDelDia.length === 0 && faltantesDia.length === 0 && (
            <div className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
              {etiqueta.esHoy
                ? 'Aún no hay tomas registradas ni con horario vencido hoy.'
                : 'Sin registros ni dosis pendientes para este día.'}
            </div>
          )}

          {faltantesDia.length > 0 && (
            <div className="pt-2.5 space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                {etiqueta.esHoy ? `Pendientes hoy (${faltantesDia.length})` : `Sin confirmar ese día (${faltantesDia.length})`}
              </span>
              {faltantesDia.map((f) => {
                const keyFaltante = `${f.medicamento.id}_${f.toma.horaProgramadaId}`;
                const enProceso = procesandoFaltante === keyFaltante;
                const eligiendo = eligiendoMotivoKey === keyFaltante;
                return (
                  <div
                    key={`miss_${keyFaltante}`}
                    className="px-3 py-2 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <div className="min-w-0">
                          <span className="font-bold text-rose-900 dark:text-rose-200 block truncate">
                            {f.medicamento.nombre}
                          </span>
                          <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 block">
                            {formatearHora12h(f.horaSugerida)}
                            {f.totalMed > 1 ? ` · Toma ${f.idxEnMed + 1} de ${f.totalMed}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {typeof onMarcarNoTomadoFaltante === 'function' && (
                          <button
                            type="button"
                            disabled={enProceso}
                            onClick={() => setEligiendoMotivoKey(eligiendo ? '' : keyFaltante)}
                            className="min-h-9 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold text-[11px] shrink-0 transition active:scale-95"
                          >
                            No tomé
                          </button>
                        )}
                        {typeof onConfirmarFaltante === 'function' && (
                          <button
                            type="button"
                            disabled={enProceso}
                            onClick={() => {
                              setEligiendoMotivoKey('');
                              onConfirmarFaltante(f, fechaClave);
                            }}
                            className="min-h-9 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-[11px] flex items-center gap-1 shrink-0 transition active:scale-95"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{enProceso ? '...' : 'Lo tomé'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {eligiendo && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-rose-200 dark:border-rose-900/50">
                        {MOTIVOS_NO_TOMADO_HISTORIAL.map((motivo) => (
                          <button
                            key={motivo}
                            type="button"
                            disabled={enProceso}
                            onClick={() => {
                              setEligiendoMotivoKey('');
                              onMarcarNoTomadoFaltante(f, fechaClave, motivo);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                          >
                            {motivo}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
      </PanelColapsable>
    </div>
  );
});

export default TarjetaDiaHistorial;
