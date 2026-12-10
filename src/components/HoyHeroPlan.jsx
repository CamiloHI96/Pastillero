import React from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronUp, ArrowDown, Plus, Sparkles, BellOff, AlertTriangle, Clock, UserCheck, LayoutGrid, ListChecks } from 'lucide-react';
import { formatearFechaES } from '../utils/timeUtils';
import { esAndroidNativo, esPlataformaNativa } from '../platform/entorno';
import { necesitaPermisosAlarmasNativas } from '../platform/alarmas';
import { PanelColapsable } from './FeedbackUI';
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
        aria-expanded={abierta}
        onClick={onToggle}
        className="w-full px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition active:scale-[0.99]"
      >
        <span className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Ya tomados hoy ({total})</span>
        </span>
        {abierta ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
      </button>
      <PanelColapsable abierto={abierta} className="space-y-2.5 pt-1">
        {children}
      </PanelColapsable>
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
 * Banner compacto visible en nativo cuando faltan permisos críticos para alarmas o exactitud Android.
 */
export function BannerPermisoAlarmas({
  hayMedicamentosActivos = false,
  estadoPermisoAlarmas,
  onSolicitarPermiso,
  onAbrirAjusteExacto
}) {
  const { faltaPermiso, faltaExacto } = necesitaPermisosAlarmasNativas(
    estadoPermisoAlarmas,
    esPlataformaNativa(),
    esAndroidNativo()
  );
  if (!faltaPermiso && !faltaExacto) return null;

  return (
    <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100 text-xs flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <BellOff className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        <span className="leading-snug">
          {faltaPermiso
            ? hayMedicamentosActivos
              ? 'Las notificaciones de alarma están desactivadas en tu teléfono.'
              : 'Activa las notificaciones para recibir avisos cuando agregues medicamentos.'
            : 'Activa "Alarmas y recordatorios" para que tus dosis suenen a la hora exacta.'}
        </span>
      </div>
      <button
        type="button"
        onClick={faltaPermiso ? onSolicitarPermiso : onAbrirAjusteExacto}
        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] shrink-0 transition active:scale-95"
      >
        {faltaPermiso ? 'Activar avisos' : 'Permitir exactas'}
      </button>
    </div>
  );
}

/**
 * Resumen breve cuando quedaron dosis sin confirmar el día de ayer.
 */
export function BannerPendientesAyer({ pendientes = [], onIrAHistorial }) {
  if (!Array.isArray(pendientes) || pendientes.length === 0) return null;
  const medsUnicos = new Set(pendientes.map(p => p.medicamento?.id)).size;

  return (
    <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 text-xs flex items-center justify-between gap-2.5 flex-wrap">
      <div className="flex items-start gap-2 min-w-0 flex-1">
        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <span className="font-black block">
            {medsUnicos === 1
              ? 'Ayer quedó 1 medicamento sin confirmar'
              : `Ayer quedaron ${medsUnicos} medicamentos sin confirmar`}
          </span>
          <span className="text-[11px] text-amber-800 dark:text-amber-200 block leading-snug">
            Toca «Ver historial» para revisar o confirmar los de ayer.
          </span>
        </div>
      </div>
      {typeof onIrAHistorial === 'function' && (
        <button
          type="button"
          onClick={onIrAHistorial}
          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-[11px] shrink-0 transition active:scale-95"
        >
          Ver historial
        </button>
      )}
    </div>
  );
}

/**
 * Aviso destacado cuando una o más tomas de hoy superaron su hora programada.
 */
export function BannerTomasAtrasadas({ cantidad = 0 }) {
  if (!cantidad || cantidad <= 0) return null;
  return (
    <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 text-xs flex items-start gap-2.5">
      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
      <span className="leading-snug">
        <strong>{cantidad === 1 ? '1 toma ya pasó su hora programada.' : `${cantidad} tomas ya pasaron su hora programada.`}</strong>{' '}
        Tómala en cuanto puedas o verifica con tu horario antes de la siguiente dosis.
      </span>
    </div>
  );
}

/**
 * Aviso amigable en Hoy cuando aún no hay ficha médica SOS configurada.
 */
export function BannerFichaSOSVacia({ visible, onIrAPerfil }) {
  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={onIrAPerfil}
      className="w-full p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 text-left transition active:scale-[0.99]"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <UserCheck className="w-5 h-5 text-amber-600 shrink-0" />
        <div className="min-w-0">
          <span className="text-xs font-black text-amber-900 dark:text-amber-200 block">Tu ficha SOS está vacía</span>
          <span className="text-[11px] text-amber-700 dark:text-amber-300/90 block">Toca aquí para guardar nombre, sangre y contacto de emergencia</span>
        </div>
      </div>
    </button>
  );
}

/**
 * Selector Tarjetas vs Lista rápida con contador de tomas pendientes.
 */
export function SelectorModoVistaHoy({ vistaCompacta, onToggleVista, esHoy, pendientesCount }) {
  return (
    <div className="bg-white dark:bg-slate-800/90 p-3 rounded-2xl border border-slate-300 dark:border-slate-700 flex items-center justify-between gap-2 flex-wrap shadow-sm">
      <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => onToggleVista(false)}
          className={`min-h-10 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition ${!vistaCompacta ? 'bg-white dark:bg-slate-800 text-sky-600 shadow-sm' : 'text-slate-500'}`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Tarjetas</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleVista(true)}
          className={`min-h-10 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition ${vistaCompacta ? 'bg-white dark:bg-slate-800 text-sky-600 shadow-sm' : 'text-slate-500'}`}
        >
          <ListChecks className="w-4 h-4" />
          <span>Lista rápida</span>
        </button>
      </div>
      {esHoy && (
        <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 px-2">
          {pendientesCount === 0
            ? '¡Todo revisado hoy!'
            : `${pendientesCount} ${pendientesCount === 1 ? 'toma pendiente' : 'tomas pendientes'}`}
        </span>
      )}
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
  textoAtraso = '',
  onToggleDetalle,
  onMarcarTomado,
  onDeshacerToma,
  onMarcarNoTomado = null
}) {
  if (vistaCompacta) {
    return (
      <FilaCompactaToma
        medicamento={item.medicamento}
        toma={item.toma}
        idxEnMed={item.idxEnMed}
        totalMed={item.totalMed}
        horaSugerida={item.horaSugerida}
        textoAtraso={textoAtraso}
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
      textoAtraso={textoAtraso}
      textoDiasRestantes={textoDiasRestantes}
      esHoy={esHoy}
      modoGrande={modoGrande}
      detalleVisible={detalleVisible}
      procesandoToma={procesandoToma}
      onToggleDetalle={onToggleDetalle}
      onMarcarTomado={onMarcarTomado}
      onDeshacerToma={onDeshacerToma}
      onMarcarNoTomado={onMarcarNoTomado}
    />
  );
});
