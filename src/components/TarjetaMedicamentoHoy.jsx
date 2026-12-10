import React from 'react';
import { CheckCircle2, HeartPulse, RotateCcw, ChevronDown, ChevronUp, Ban } from 'lucide-react';
import { obtenerTextoFrecuencia } from '../utils/timeUtils';
import { obtenerMotivoNoTomado } from '../utils/adherenciaUtils';
import { limpiarProposito } from '../utils/archivoUtils';
import { PanelColapsable } from './FeedbackUI';
import {
  CajaIndicacionToma,
  obtenerTextoDiasRestantes,
  CabeceraTomaAmigable,
  BotonEstadoToma,
  formatearHoraTomaHoy
} from './HoyTarjetaPartes';

export { CajaIndicacionToma, obtenerTextoDiasRestantes };

const MOTIVOS_NO_TOMADO = ['Me lo suspendieron', 'Sin existencias', 'Decidí no tomarlo'];

function obtenerEtiquetaBotonToma(idx, total) {
  if (total === 2) return idx === 0 ? '1ª Toma (Mañana)' : '2ª Toma (Tarde)';
  return `Toma ${idx + 1}`;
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
  textoAtraso = '',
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
  const horaLegible = formatearHoraTomaHoy(horaSugerida);

  return (
    <div className={`tomas-container card-enter card-interactive rounded-3xl p-4 sm:p-5 border space-y-3 ${
      toma.estaTomada
        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-900/50'
        : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 shadow-sm'
    }`}>
      <CabeceraTomaAmigable
        med={med}
        cantPorToma={cantPorToma}
        subBadge={totalMed > 1 ? `Toma ${idxEnMed + 1} de ${totalMed}` : ''}
        horaLegible={horaLegible}
        textoAtraso={!toma.estaResuelta && esHoy ? textoAtraso : ''}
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
  textoAtraso = '',
  headingLevel = 'h4',
  textoDiasRestantes = null,
  esHoy,
  modoGrande,
  detalleVisible,
  procesandoToma,
  onToggleDetalle,
  onMarcarTomado,
  onDeshacerToma,
  onMarcarNoTomado = null
}) {
  const cantPorToma = Math.max(1, Number(med.cantidadPorToma) || 1);
  const completadasMed = tomas.filter(t => t.estaTomada).length;
  const todasResueltas = tomas.every(t => t.estaResuelta);
  const esTomaUnica = tomas.length === 1;
  const motivoNoTomado = esTomaUnica && tomas[0]?.estaNoTomada
    ? obtenerMotivoNoTomado(tomas[0].registroHistorial?.estado)
    : '';
  const tomaPendienteDetalle = tomas.find(t => !t.estaResuelta) || null;
  const subBadge = motivoNoTomado
    ? motivoNoTomado
    : idxEnFranja !== null && totalMed > 1
    ? `Toma ${idxEnFranja + 1} de ${totalMed}`
    : tomas.length > 1
    ? `${completadasMed}/${tomas.length} tomadas`
    : '';
  const horaLegible = formatearHoraTomaHoy(horaSugerida);
  const propositoLimpio = limpiarProposito(med.proposito);

  return (
    <div className={`tomas-container card-enter card-interactive rounded-3xl p-4 sm:p-5 border shadow-sm space-y-3 ${
      todasResueltas
        ? 'border-emerald-300 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/15'
        : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
    }`}>
      <CabeceraTomaAmigable
        med={med}
        cantPorToma={cantPorToma}
        subBadge={subBadge}
        horaLegible={horaLegible}
        textoAtraso={!todasResueltas && esHoy ? textoAtraso : ''}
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
                className={`${sizeTomaClass} pop-check h-auto py-2 px-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold flex items-center justify-center gap-1.5 text-center leading-tight transition active:scale-95`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{etiqueta}</span>
                <RotateCcw className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </button>
            ) : toma.estaNoTomada ? (
              <button
                key={tomaKey}
                type="button"
                onClick={() => onDeshacerToma(toma)}
                title="Toca para volver a pendiente"
                className={`${sizeTomaClass} h-auto py-2 px-3 rounded-2xl bg-slate-100 dark:bg-slate-700/70 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold flex items-center justify-center gap-1.5 text-center leading-tight transition active:scale-95`}
              >
                <Ban className="w-4 h-4 text-amber-500 shrink-0" />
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
          aria-expanded={detalleVisible}
          onClick={() => onToggleDetalle(med.id)}
          className="text-xs font-bold text-slate-600 hover:text-sky-600 dark:text-slate-300 flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700/60 border border-slate-300 dark:border-slate-600 shrink-0 transition active:scale-95"
        >
          <span>{detalleVisible ? 'Ocultar' : 'Detalle'}</span>
          {detalleVisible ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      <PanelColapsable abierto={detalleVisible} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 text-xs sm:text-sm space-y-2">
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
        {esHoy && tomaPendienteDetalle && typeof onMarcarNoTomado === 'function' && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-700/70 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
              ¿No la vas a tomar hoy? Registra el motivo:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MOTIVOS_NO_TOMADO.map((motivo) => (
                <button
                  key={motivo}
                  type="button"
                  onClick={() => onMarcarNoTomado(tomaPendienteDetalle, motivo)}
                  className="px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition active:scale-95"
                >
                  {motivo}
                </button>
              ))}
            </div>
          </div>
        )}
      </PanelColapsable>
    </div>
  );
});

export default TarjetaMedicamentoHoy;
