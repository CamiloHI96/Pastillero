import React from 'react';
import { Plus, Edit2, Trash2, Archive, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { obtenerTextoFrecuencia, esTratamientoFinalizado, calcularDiasStockRestante } from '../utils/timeUtils';
import { obtenerIconoFormato, obtenerUnidadStock } from '../utils/formatoUtils';
import { FRANJAS_MAPA, formatearHora12h } from '../utils/horariosPlan';
import { limpiarProposito } from '../utils/archivoUtils';
import { CajaIndicacionToma } from './TarjetaMedicamentoHoy';

/**
 * Tarjeta del catálogo de medicamentos activos con stock estimado en días, franjas y acciones rápidas.
 */
const TarjetaMedicamentoCatalogo = React.memo(function TarjetaMedicamentoCatalogo({
  med,
  detalleVisible,
  onToggleDetalle,
  onRecargar,
  onEditar,
  onConfirmarAccion
}) {
  const diasAutonomia = React.useMemo(
    () => calcularDiasStockRestante(med),
    [med.stock, med.frecuenciaHoras, med.cantidadPorToma, med.pauta, med.horasSugeridas]
  );
  const stockBajo = med.stock < 5 || (diasAutonomia !== null && diasAutonomia <= 5);
  const finalizado = esTratamientoFinalizado(med);
  const cantPorToma = Math.max(1, Number(med.cantidadPorToma) || 1);

  return (
    <div className="tomas-container bg-white dark:bg-slate-800 rounded-3xl p-4 sm:p-5 border border-slate-300 dark:border-slate-700 shadow-sm transition space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {obtenerIconoFormato(med.tipoFormato, 'w-6 h-6 mt-0.5')}
          <div className="min-w-0 flex-1 space-y-1.5">
            <h4 className="font-black text-slate-900 dark:text-white leading-snug med-title-fluid">
              {med.nombre}
            </h4>

            <div className="flex items-center gap-2 flex-wrap text-sm sm:text-base font-bold text-slate-700 dark:text-slate-200">
              <span>
                {cantPorToma} {cantPorToma === 1 ? 'unidad' : 'unidades'}
                {med.dosis ? ` · ${med.dosis}` : ''}
              </span>
            </div>

            {((Array.isArray(med.bloquesHorarios) && med.bloquesHorarios.length > 0) || stockBajo || med.fechaFin) && (
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                {Array.isArray(med.bloquesHorarios) && med.bloquesHorarios.map((bId, i) => {
                  const meta = FRANJAS_MAPA[bId];
                  if (!meta) return null;
                  const hora12 = formatearHora12h(Array.isArray(med.horasSugeridas) ? med.horasSugeridas[i] : '');
                  return (
                    <span
                      key={`${bId}-${i}`}
                      className="text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 inline-flex items-center gap-1"
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{meta.label}{hora12 ? ` · ${hora12}` : ''}</span>
                    </span>
                  );
                })}

                {stockBajo && (
                  <>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-xl bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                      {med.stock === 0
                        ? 'Agotado'
                        : diasAutonomia !== null && diasAutonomia <= 5
                        ? `${med.stock} ${obtenerUnidadStock(med.tipoFormato)} (~${diasAutonomia}d)`
                        : `Quedan ${med.stock} ${obtenerUnidadStock(med.tipoFormato)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRecargar(med)}
                      className="text-xs font-black px-2.5 py-0.5 rounded-xl bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-0.5 transition active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Recargar</span>
                    </button>
                  </>
                )}

                {med.fechaFin && (
                  <span className={`font-bold px-2.5 py-0.5 rounded-xl text-xs ${
                    finalizado
                      ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                      : 'bg-sky-50 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300'
                  }`}>
                    {finalizado ? 'Finalizado' : 'Temporal'}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleDetalle(med.id)}
          className="min-h-11 h-auto py-2 px-3 rounded-2xl bg-slate-100 dark:bg-slate-700/70 border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-bold text-slate-700 hover:text-sky-600 dark:text-slate-200 flex items-center gap-1 shrink-0 transition active:scale-95"
        >
          <span>{detalleVisible ? 'Ocultar' : 'Detalle'}</span>
          {detalleVisible ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
        </button>
      </div>

      <CajaIndicacionToma texto={med.indicacionToma} />

      {detalleVisible && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-700/70 space-y-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm space-y-2">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                Para qué sirve
              </span>
              <p className="font-semibold text-sky-700 dark:text-sky-400">
                {limpiarProposito(med.proposito) || 'Sin especificar (puedes completarlo en Editar o con IA)'}
              </p>
            </div>

            {med.motivoOrden && (
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                  Motivo del horario
                </span>
                <p className="font-medium text-emerald-700 dark:text-emerald-300">
                  {med.motivoOrden}
                </p>
              </div>
            )}

            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                Frecuencia
              </span>
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                {obtenerTextoFrecuencia(med)}
              </p>
            </div>

            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                Inventario en caja
              </span>
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                {med.stock} {obtenerUnidadStock(med.tipoFormato)} disponibles
                {diasAutonomia !== null && med.stock > 0 ? ` · Alcanza ~${diasAutonomia} ${diasAutonomia === 1 ? 'día' : 'días'}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => onRecargar(med)}
              className="min-h-10 h-auto py-2 text-xs font-bold px-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 transition active:scale-95 flex items-center justify-center gap-1 leading-tight"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Recargar</span>
            </button>
            <button
              type="button"
              onClick={() => onEditar(med)}
              className="min-h-10 h-auto py-2 text-xs font-bold px-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 transition active:scale-95 flex items-center justify-center gap-1 leading-tight"
            >
              <Edit2 className="w-3.5 h-3.5 shrink-0" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              onClick={() => onConfirmarAccion({ tipo: 'archivar', med })}
              className="min-h-10 h-auto py-2 text-xs font-bold px-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 transition active:scale-95 flex items-center justify-center gap-1 leading-tight"
            >
              <Archive className="w-3.5 h-3.5 shrink-0" />
              <span>Archivar</span>
            </button>
            <button
              type="button"
              onClick={() => onConfirmarAccion({ tipo: 'eliminar', med })}
              className="min-h-10 h-auto py-2 text-xs font-bold px-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 transition active:scale-95 flex items-center justify-center gap-1 leading-tight"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Eliminar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

export default TarjetaMedicamentoCatalogo;
