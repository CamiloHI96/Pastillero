import React from 'react';
import { CheckCircle2, RotateCcw, Clock, Ban } from 'lucide-react';
import { diasRestantesTratamiento } from '../utils/timeUtils';
import { obtenerIconoFormato } from '../utils/formatoUtils';
import { formatearHora12h } from '../utils/horariosPlan';

/**
 * Recuadro verde amigable y legible para la indicación de toma (reutilizado en Hoy y Medicamentos).
 */
export function CajaIndicacionToma({ texto, grande = false }) {
  if (!texto) return null;
  return (
    <div className={`px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 font-semibold leading-snug ${
      grande ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
    }`}>
      {texto}
    </div>
  );
}

export function obtenerTextoDiasRestantes(med) {
  const dias = diasRestantesTratamiento(med);
  if (dias === null) return '';
  if (dias === 0) return 'Termina hoy';
  return dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`;
}

/**
 * Cabecera amigable compartida entre Lista rápida y Tarjetas (ícono, título, dosis, hora 12h y botón derecho).
 */
export function CabeceraTomaAmigable({
  med,
  cantPorToma,
  subBadge = '',
  horaLegible = '',
  textoAtraso = '',
  modoGrande = false,
  headingLevel = 'h4',
  textoDiasRestantes = null,
  accionDerecha = null
}) {
  const HeadingTag = headingLevel === 'h3' ? 'h3' : 'h4';
  const textoRestante = textoDiasRestantes !== null ? textoDiasRestantes : obtenerTextoDiasRestantes(med);
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {obtenerIconoFormato(med.tipoFormato, modoGrande ? 'w-7 h-7 mt-0.5' : 'w-6 h-6 mt-0.5')}
        <div className="min-w-0 flex-1 space-y-1.5">
          <HeadingTag className={`font-black text-slate-900 dark:text-white leading-snug ${
            modoGrande ? 'text-2xl' : 'med-title-fluid'
          }`}>
            {med.nombre}
          </HeadingTag>

          <div className={`font-bold text-slate-700 dark:text-slate-200 ${
            modoGrande ? 'text-base' : 'text-sm sm:text-base'
          }`}>
            {cantPorToma} {cantPorToma === 1 ? 'unidad' : 'unidades'}
            {med.dosis ? ` · ${med.dosis}` : ''}
          </div>

          {(horaLegible || subBadge || textoRestante || textoAtraso) && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {horaLegible && (
                <span className="text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{horaLegible}</span>
                </span>
              )}
              {textoAtraso && (
                <span className="text-xs font-black px-2.5 py-0.5 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800">
                  {textoAtraso}
                </span>
              )}
              {subBadge && (
                <span className="text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                  {subBadge}
                </span>
              )}
              {textoRestante && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                  {textoRestante}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {accionDerecha}
    </div>
  );
}

/**
 * Botón táctil único para confirmar toma, marcar como pendiente o deshacer con micro-animación.
 */
export function BotonEstadoToma({ toma, enProceso, grande = false, onMarcarTomado, onDeshacerToma }) {
  const sizeClass = grande ? 'min-h-14 text-base' : 'min-h-12 text-sm';
  if (toma.estaTomada) {
    return (
      <button
        type="button"
        onClick={() => onDeshacerToma(toma)}
        title="Toca para deshacer esta toma"
        className={`${sizeClass} pop-check h-auto py-2 px-3.5 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold flex items-center gap-1.5 shrink-0 transition active:scale-95`}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Tomado</span>
        <RotateCcw className="w-3.5 h-3.5 opacity-75 shrink-0" />
      </button>
    );
  }
  if (toma.estaNoTomada) {
    return (
      <button
        type="button"
        onClick={() => onDeshacerToma(toma)}
        title="Toca para volver a marcar como pendiente"
        className={`${sizeClass} h-auto py-2 px-3 rounded-2xl bg-slate-100 dark:bg-slate-700/80 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 shrink-0 transition active:scale-95`}
      >
        <Ban className="w-4 h-4 shrink-0 text-amber-500" />
        <span>No tomada</span>
        <RotateCcw className="w-3.5 h-3.5 opacity-75 shrink-0" />
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={enProceso}
      onClick={() => onMarcarTomado(toma)}
      className={`${sizeClass} h-auto py-2 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black flex items-center gap-1.5 shrink-0 shadow-sm transition active:scale-95`}
    >
      <CheckCircle2 className="w-5 h-5 shrink-0" />
      <span>{enProceso ? '...' : 'Tomar'}</span>
    </button>
  );
}

/**
 * Formatea una hora sugerida 24h en texto amigable 12h usando el helper central.
 */
export function formatearHoraTomaHoy(horaSugerida) {
  return formatearHora12h(horaSugerida);
}
