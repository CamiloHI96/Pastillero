import React from 'react';
import {
  CheckCircle2, HeartPulse, RotateCcw, ChevronDown, ChevronUp, Clock
} from 'lucide-react';
import { obtenerTextoFrecuencia, diasRestantesTratamiento } from '../utils/timeUtils';
import { obtenerIconoFormato } from '../utils/formatoUtils';
import { formatearHora12h } from '../utils/horariosPlan';
import { limpiarProposito } from '../utils/archivoUtils';

function obtenerEtiquetaBotonToma(idx, total) {
  if (total === 2) return idx === 0 ? '1ª Toma (Mañana)' : '2ª Toma (Tarde)';
  return `Toma ${idx + 1}`;
}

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
function CabeceraTomaAmigable({
  med,
  cantPorToma,
  subBadge = '',
  horaLegible = '',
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

          {(horaLegible || subBadge || textoRestante) && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {horaLegible && (
                <span className="text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{horaLegible}</span>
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

function BotonEstadoToma({ toma, enProceso, grande = false, onMarcarTomado, onDeshacerToma }) {
  const sizeClass = grande ? 'min-h-14 text-base' : 'min-h-12 text-sm';
  if (toma.estaTomada) {
    return (
      <button
        type="button"
        onClick={() => onDeshacerToma(toma)}
        title="Toca para deshacer esta toma"
        className={`${sizeClass} h-auto py-2 px-3.5 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold flex items-center gap-1.5 shrink-0 transition active:scale-95`}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Tomado</span>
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
 * Fila amigable de 1 toma para vista Lista rápida (memorizada con React.memo).
 */
export const FilaCompactaToma = React.memo(function FilaCompactaToma({
  medicamento: med,
  toma,
  idxEnMed = 0,
  totalMed = 1,
  horaSugerida = '',
  headingLevel = 'h4',
  textoDiasRestantes = null,
  esHoy,
  procesandoToma,
  onMarcarTomado,
  onDeshacerToma
}) {
  const tomaKey = `${med.id}_${toma.horaProgramadaId}`;
  const enProceso = procesandoToma === tomaKey;
  const cantPorToma = Math.max(1, Number(med.cantidadPorToma) || 1);
  const horaLegible = formatearHora12h(horaSugerida);

  return (
    <div className={`tomas-container rounded-3xl p-4 sm:p-5 border space-y-3 transition ${
      toma.estaTomada
        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-900/50'
        : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 shadow-sm'
    }`}>
      <CabeceraTomaAmigable
        med={med}
        cantPorToma={cantPorToma}
        subBadge={totalMed > 1 ? `Toma ${idxEnMed + 1} de ${totalMed}` : ''}
        horaLegible={horaLegible}
        headingLevel={headingLevel}
        textoDiasRestantes={textoDiasRestantes}
        accionDerecha={esHoy ? (
          <BotonEstadoToma
            toma={toma}
            enProceso={enProceso}
            onMarcarTomado={onMarcarTomado}
            onDeshacerToma={onDeshacerToma}
          />
        ) : null}
      />
      <CajaIndicacionToma texto={med.indicacionToma} />
    </div>
  );
});

/**
 * Tarjeta amigable de medicamento en HoyView (sin mostrar inventario; enfocado en la toma diaria).
 */
const TarjetaMedicamentoHoy = React.memo(function TarjetaMedicamentoHoy({
  medicamento: med,
  tomas,
  idxEnFranja = null,
  totalMed = null,
  horaSugerida = '',
  headingLevel = 'h4',
  textoDiasRestantes = null,
  esHoy,
  modoGrande,
  detalleVisible,
  procesandoToma,
  onToggleDetalle,
  onMarcarTomado,
  onDeshacerToma
}) {
  const cantPorToma = Math.max(1, Number(med.cantidadPorToma) || 1);
  const completadasMed = tomas.filter(t => t.estaTomada).length;
  const todasHechas = completadasMed === tomas.length;
  const esTomaUnica = tomas.length === 1;
  const subBadge = idxEnFranja !== null && totalMed > 1
    ? `Toma ${idxEnFranja + 1} de ${totalMed}`
    : tomas.length > 1
    ? `${completadasMed}/${tomas.length} tomadas`
    : '';
  const horaLegible = formatearHora12h(horaSugerida);
  const propositoLimpio = limpiarProposito(med.proposito);

  return (
    <div className={`tomas-container rounded-3xl p-4 sm:p-5 border transition-all duration-200 shadow-sm space-y-3 ${
      todasHechas
        ? 'border-emerald-300 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/15'
        : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
    }`}>
      <CabeceraTomaAmigable
        med={med}
        cantPorToma={cantPorToma}
        subBadge={subBadge}
        horaLegible={horaLegible}
        modoGrande={modoGrande}
        headingLevel={headingLevel}
        textoDiasRestantes={textoDiasRestantes}
        accionDerecha={esHoy && esTomaUnica ? (
          <BotonEstadoToma
            toma={tomas[0]}
            enProceso={procesandoToma === `${med.id}_${tomas[0].horaProgramadaId}`}
            grande={modoGrande}
            onMarcarTomado={onMarcarTomado}
            onDeshacerToma={onDeshacerToma}
          />
        ) : null}
      />

      <CajaIndicacionToma texto={med.indicacionToma} grande={modoGrande} />

      {esHoy && !esTomaUnica && (
        <div className={`${tomas.length >= 3 ? 'tomas-grid-multi' : 'tomas-grid'} pt-1`}>
          {tomas.map((toma, idx) => {
            const tomaKey = `${med.id}_${toma.horaProgramadaId}`;
            const etiqueta = obtenerEtiquetaBotonToma(idx, tomas.length);
            const enProceso = procesandoToma === tomaKey;
            const sizeTomaClass = modoGrande ? 'min-h-14 text-sm sm:text-base' : 'min-h-12 text-xs sm:text-sm';
            return toma.estaTomada ? (
              <button
                key={tomaKey}
                type="button"
                onClick={() => onDeshacerToma(toma)}
                title="Toca para deshacer esta toma"
                className={`${sizeTomaClass} h-auto py-2 px-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold flex items-center justify-center gap-1.5 text-center leading-tight transition active:scale-95`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{etiqueta}</span>
                <RotateCcw className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </button>
            ) : (
              <button
                key={tomaKey}
                type="button"
                disabled={enProceso}
                onClick={() => onMarcarTomado(toma)}
                className={`${sizeTomaClass} h-auto py-2 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black flex items-center justify-center gap-1.5 text-center leading-tight shadow-sm transition active:scale-95`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{enProceso ? 'Guardando...' : etiqueta}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex justify-end">
        <button
          type="button"
          onClick={() => onToggleDetalle(med.id)}
          className="text-xs font-bold text-slate-600 hover:text-sky-600 dark:text-slate-300 flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700/60 border border-slate-300 dark:border-slate-600 shrink-0 transition"
        >
          <span>{detalleVisible ? 'Ocultar' : 'Detalle'}</span>
          {detalleVisible ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {detalleVisible && (
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 text-xs sm:text-sm space-y-2">
          {propositoLimpio && (
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <HeartPulse className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>Para qué sirve</span>
              </span>
              <p className="font-semibold text-sky-700 dark:text-sky-400 mt-0.5">
                {propositoLimpio}
              </p>
            </div>
          )}
          {med.motivoOrden && (
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                Motivo del horario
              </span>
              <p className="text-emerald-700 dark:text-emerald-300 font-medium mt-0.5">
                {med.motivoOrden}
              </p>
            </div>
          )}
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
              Frecuencia
            </span>
            <p className="font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
              {obtenerTextoFrecuencia(med)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
});

export default TarjetaMedicamentoHoy;
