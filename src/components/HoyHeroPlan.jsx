import React from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronUp, ArrowDown, Plus, Sparkles } from 'lucide-react';
import { formatearFechaES } from '../utils/timeUtils';
import TarjetaMedicamentoHoy, { FilaCompactaToma } from './TarjetaMedicamentoHoy';

/**
 * Cabecera azul diaria con conteo de tomas pendientes/resueltas y barra de progreso.
 */
export function HoyHeroPlan({
  fechaSeleccionada,
  esHoy,
  modoGrande,
  tomasCompletadasCount,
  tomasPendientesCount,
  todasLasTomasCount,
  gruposMedicamentosCount,
  porcentajeHoy,
  franjaActualLabel = '',
  onIrAFranjaActual = null
}) {
  return (
    <section className="bg-gradient-to-r from-sky-500 to-indigo-600 rounded-3xl p-5 sm:p-6 text-white shadow-lg shadow-sky-500/20 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="w-5 h-5 text-sky-200 shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-sky-100 truncate">
            {formatearFechaES(fechaSeleccionada, { weekday: 'long', day: 'numeric', month: 'long' })}
          </span>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 bg-white/20 rounded-full shrink-0">
          {esHoy ? `${tomasCompletadasCount} de ${todasLasTomasCount}` : `${gruposMedicamentosCount} medicamentos`}
        </span>
      </div>

      <div>
        <h2 className={`${modoGrande ? 'text-3xl' : 'text-2xl'} font-black`}>
          {esHoy ? 'Tu Plan de Hoy' : `Plan del ${formatearFechaES(fechaSeleccionada, { weekday: 'long' })}`}
        </h2>
        <p className="text-xs text-sky-100 mt-1">
          {esHoy
            ? tomasPendientesCount > 0
              ? `Tienes ${tomasPendientesCount} ${tomasPendientesCount === 1 ? 'toma pendiente' : 'tomas pendientes'} en ${gruposMedicamentosCount} medicamentos.`
              : todasLasTomasCount > 0
              ? '¡Excelente! Todas las tomas de hoy han sido completadas.'
              : 'No tienes tomas programadas para hoy.'
            : gruposMedicamentosCount > 0
            ? `Vista previa: ${gruposMedicamentosCount} medicamentos (${todasLasTomasCount} tomas) este día.`
            : 'Ningún medicamento activo corresponde a este día.'}
        </p>
      </div>

      {esHoy && todasLasTomasCount > 0 && (
        <div className="pt-0.5 space-y-1.5">
          <progress
            value={porcentajeHoy}
            max={100}
            aria-label="Progreso diario de tomas"
            className={`pastillero-progress ${porcentajeHoy === 100 ? 'pastillero-progress-ok' : ''}`}
          />
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-sky-100">
            <span>Progreso diario · {porcentajeHoy}% completado</span>
            {franjaActualLabel && onIrAFranjaActual && tomasPendientesCount > 0 && (
              <button
                type="button"
                onClick={onIrAFranjaActual}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition"
              >
                <span>Ir a {franjaActualLabel}</span>
                <ArrowDown className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Sección colapsable compartida de tomas completadas en el día.
 */
export function SeccionCompletadasHoy({ total, abierta, onToggle, children }) {
  if (total <= 0) return null;
  return (
    <div className="space-y-2.5 pt-1">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition"
      >
        <span className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Ya tomados hoy ({total})</span>
        </span>
        {abierta ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
      </button>
      {abierta && <div className="space-y-2.5">{children}</div>}
    </div>
  );
}

/**
 * Tarjeta vacía en Hoy cuando aún no existen medicamentos activos.
 */
export function HoySinMedicamentosCard({ onIrAMedicamentos, onCargarDemo, cargandoDemo }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 text-center border border-slate-300 dark:border-slate-700 shadow-sm space-y-4">
      <div className="w-16 h-16 bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-300 rounded-2xl flex items-center justify-center mx-auto text-3xl">💊</div>
      <h3 className="text-lg font-bold text-slate-900 dark:text-white">Sin medicamentos configurados</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
        Añade tu primer medicamento o carga una receta de ejemplo para ver cómo funciona tu agenda diaria.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
        <button type="button" onClick={onIrAMedicamentos} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-700 text-white font-bold px-6 py-3 rounded-2xl shadow-md transition active:scale-95">
          <Plus className="w-5 h-5" />
          <span>Agregar Medicamento</span>
        </button>
        <button
          type="button"
          disabled={cargandoDemo}
          onClick={onCargarDemo}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/70 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold px-5 py-3 rounded-2xl transition active:scale-95 disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4 text-sky-500" />
          <span>{cargandoDemo ? 'Cargando...' : 'Cargar receta de ejemplo'}</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Elemento memorizado dentro de una franja horaria (Vista Compacta o Tarjeta).
 */
export const ItemFranjaHoy = React.memo(function ItemFranjaHoy({
  item,
  vistaCompacta,
  esHoy,
  modoGrande,
  detalleVisible,
  procesandoToma,
  textoDiasRestantes,
  onToggleDetalle,
  onMarcarTomado,
  onDeshacerToma
}) {
  if (vistaCompacta) {
    return (
      <FilaCompactaToma
        medicamento={item.medicamento}
        toma={item.toma}
        idxEnMed={item.idxEnMed}
        totalMed={item.totalMed}
        horaSugerida={item.horaSugerida}
        textoDiasRestantes={textoDiasRestantes}
        esHoy={esHoy}
        procesandoToma={procesandoToma}
        onMarcarTomado={onMarcarTomado}
        onDeshacerToma={onDeshacerToma}
      />
    );
  }
  return (
    <TarjetaMedicamentoHoy
      medicamento={item.medicamento}
      tomas={[item.toma]}
      idxEnFranja={item.idxEnMed}
      totalMed={item.totalMed}
      horaSugerida={item.horaSugerida}
      textoDiasRestantes={textoDiasRestantes}
      esHoy={esHoy}
      modoGrande={modoGrande}
      detalleVisible={detalleVisible}
      procesandoToma={procesandoToma}
      onToggleDetalle={onToggleDetalle}
      onMarcarTomado={onMarcarTomado}
      onDeshacerToma={onDeshacerToma}
    />
  );
});
