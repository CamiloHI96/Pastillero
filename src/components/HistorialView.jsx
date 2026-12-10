import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { History, Trash2, Filter, FileText, Flame } from 'lucide-react';
import { calcularRachaCumplimiento, formatearFechaLocalISO } from '../utils/timeUtils';
import { calcularAdherenciaReal } from '../utils/adherenciaUtils';
import {
  agruparHistorialFiltrado,
  calcularFaltantesPorDia,
  construirResumenSemanaHistorial,
  obtenerEtiquetaDiaHistorial
} from '../utils/historialUtils';
import { registrarBackHandler } from '../utils/backNavigation';
import { deshacerTomaEnBD, vaciarHistorialConRestitucion, registrarTomaEnBD, registrarNoTomadoEnBD } from '../db/operaciones';
import { useAvisoTemporal } from '../utils/uiHooks';
import { ConfirmDialog, AlertBanner, SearchBarInput } from './FeedbackUI';
import ResumenAdherenciaSemana from './ResumenAdherenciaSemana';
import TarjetaDiaHistorial from './TarjetaDiaHistorial';

const ResumenMedicoDialog = lazy(() => import('./ResumenMedicoDialog'));
const DIAS_POR_PAGINA = 14;

export default function HistorialView({
  historial = [],
  totalHistorialBD = null,
  medicamentos = [],
  paciente = null,
  diaInicial = null,
  estaOnline = true,
  onRecargarDatos,
  onCargarTodoHistorial
}) {
  const [hoyStr, setHoyStr] = useState(() => formatearFechaLocalISO(new Date()));
  const [filtroMedId, setFiltroMedId] = useState('todos');
  const [filtroRango, setFiltroRango] = useState(diaInicial ? 'semana' : 'hoy'); // 'todos' | 'hoy' | 'semana'
  const [busqueda, setBusqueda] = useState('');
  const [diaSeleccionado, setDiaSeleccionado] = useState(() => diaInicial || formatearFechaLocalISO(new Date()));
  const [diasColapsados, setDiasColapsados] = useState({});
  const [aviso, mostrarAviso] = useAvisoTemporal(4000);
  const [procesandoFaltante, setProcesandoFaltante] = useState('');
  const [confirmVaciar, setConfirmVaciar] = useState(false);
  const [resumenAbierto, setResumenAbierto] = useState(false);
  const [limiteDias, setLimiteDias] = useState(DIAS_POR_PAGINA);

  useEffect(() => {
    const revisarDia = () => {
      const nuevoHoy = formatearFechaLocalISO(new Date());
      setHoyStr(prev => (prev === nuevoHoy ? prev : nuevoHoy));
    };
    document.addEventListener('visibilitychange', revisarDia);
    const id = setInterval(revisarDia, 60000);
    return () => {
      document.removeEventListener('visibilitychange', revisarDia);
      clearInterval(id);
    };
  }, []);

  const prevHoyRef = useRef(hoyStr);
  useEffect(() => {
    if (diaInicial) {
      setDiaSeleccionado(diaInicial);
      setFiltroRango('semana');
    } else if (prevHoyRef.current !== hoyStr && diaSeleccionado === prevHoyRef.current) {
      setDiaSeleccionado(hoyStr);
      setFiltroRango('hoy');
    }
    prevHoyRef.current = hoyStr;
  }, [diaInicial, hoyStr, diaSeleccionado]);

  useEffect(() => {
    if (!diaSeleccionado || diaSeleccionado === hoyStr) return undefined;
    return registrarBackHandler(() => {
      setDiaSeleccionado(hoyStr);
      return true;
    });
  }, [diaSeleccionado, hoyStr]);

  const [ah, mh, dh] = hoyStr.split('-').map(Number);
  const hoyDateRef = useMemo(() => new Date(ah, mh - 1, dh, 12, 0, 0), [ah, mh, dh]);
  const ayerDate = useMemo(() => new Date(ah, mh - 1, dh - 1, 12, 0, 0), [ah, mh, dh]);
  const ayerStr = formatearFechaLocalISO(ayerDate);

  const { gruposPorDia, diasClavesOrdenadas } = useMemo(
    () =>
      agruparHistorialFiltrado({
        historial,
        medicamentos,
        filtroMedId,
        filtroRango,
        busqueda,
        diaSeleccionado,
        hoyStr,
        ayerStr,
        ayerDate
      }),
    [historial, medicamentos, filtroMedId, filtroRango, busqueda, diaSeleccionado, hoyStr, ayerDate, ayerStr]
  );

  const diasVisibles = diasClavesOrdenadas.slice(0, limiteDias);
  const obtenerEtiquetaDia = useCallback(
    (fechaClave) => obtenerEtiquetaDiaHistorial(fechaClave, hoyStr, ayerStr, hoyDateRef, ayerDate),
    [hoyStr, ayerStr, hoyDateRef, ayerDate]
  );

  const handleDeshacerToma = useCallback(async (item) => {
    try {
      const cantRestituir = await deshacerTomaEnBD(item, 1, 'HISTORIAL_TOMA_DESHECHA');
      mostrarAviso('ok', `Toma de "${item.medicamentoNombre}" deshecha (+${cantRestituir} restituida).`);
      onRecargarDatos();
    } catch (err) {
      console.error('[Pastillero] Error al deshacer toma:', err);
      mostrarAviso('error', 'No se pudo deshacer la toma.');
    }
  }, [mostrarAviso, onRecargarDatos]);

  const handleConfirmarFaltante = useCallback(async (faltante, fechaClave, { noTomado = false, motivo = '' } = {}) => {
    const clave = `${faltante.medicamento.id}_${faltante.toma.horaProgramadaId}`;
    if (procesandoFaltante) return;
    try {
      setProcesandoFaltante(clave);
      const [anio, mes, dia] = String(fechaClave || '').split('-').map(Number);
      const [hh, mm] = String(faltante.horaSugerida || '12:00').split(':').map(Number);
      const fechaLocal = new Date(
        anio || new Date().getFullYear(),
        (mes || 1) - 1,
        dia || 1,
        Number.isFinite(hh) ? hh : 12,
        Number.isFinite(mm) ? mm : 0,
        0
      );
      const payload = { ...faltante.toma, medicamento: faltante.medicamento };
      if (noTomado) {
        await registrarNoTomadoEnBD(payload, motivo, fechaLocal.toISOString());
        mostrarAviso('ok', `"${faltante.medicamento.nombre}" registrado como no tomado.`);
      } else {
        await registrarTomaEnBD(payload, fechaLocal.toISOString());
        mostrarAviso('ok', `"${faltante.medicamento.nombre}" marcado como tomado en ${fechaClave}.`);
      }
      await onRecargarDatos();
    } catch (err) {
      console.error('[Pastillero] Error confirmando toma pasada:', err);
      mostrarAviso('error', 'No se pudo actualizar la toma de ese día.');
    } finally {
      setProcesandoFaltante('');
    }
  }, [procesandoFaltante, mostrarAviso, onRecargarDatos]);

  const handleMarcarNoTomadoFaltante = useCallback(
    (faltante, fechaClave, motivo) => handleConfirmarFaltante(faltante, fechaClave, { noTomado: true, motivo }),
    [handleConfirmarFaltante]
  );

  const toggleDia = useCallback((fechaClave) => {
    setDiasColapsados(prev => ({ ...prev, [fechaClave]: !prev[fechaClave] }));
  }, []);

  const ejecutarVaciarHistorial = async () => {
    setConfirmVaciar(false);
    try {
      await vaciarHistorialConRestitucion();
      mostrarAviso('ok', 'Historial vaciado e inventario de stock restituido con éxito.');
      onRecargarDatos();
    } catch (err) {
      console.error('[Pastillero] Error al vaciar historial:', err);
      mostrarAviso('error', 'Error al vaciar el historial.');
    }
  };

  const tomasTomadas = historial.filter(h => h.estado === 'tomado').length;
  const hayVentanaParcial = totalHistorialBD !== null && totalHistorialBD > historial.length;
  const adherencia7d = useMemo(
    () => calcularAdherenciaReal(medicamentos, historial, hoyDateRef, 7),
    [medicamentos, historial, hoyDateRef]
  );
  const rachaDias = useMemo(() => calcularRachaCumplimiento(medicamentos, historial), [medicamentos, historial]);

  const faltantesPorDia = useMemo(
    () =>
      calcularFaltantesPorDia({
        diasVisibles,
        hoyStr,
        medicamentos,
        historial,
        filtroMedId,
        busqueda
      }),
    [diasVisibles, hoyStr, medicamentos, historial, filtroMedId, busqueda]
  );

  const resumenSemana = useMemo(
    () => construirResumenSemanaHistorial(medicamentos, historial, hoyDateRef),
    [medicamentos, historial, hoyDateRef]
  );

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      <div className="space-y-5 no-print">
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-3xl p-5 sm:p-6 text-white shadow-lg shadow-emerald-600/20">
        <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-200" />
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-100">Historial por Día</span>
          </div>
          <div className="flex items-center gap-1.5">
            {rachaDias > 0 && (
              <span className="text-xs font-black px-2.5 py-1 bg-amber-400/25 text-amber-100 rounded-full flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                <span>Racha {rachaDias}d</span>
              </span>
            )}
            <span className="text-xs font-semibold px-2.5 py-1 bg-white/20 rounded-full">
              {tomasTomadas}{hayVentanaParcial ? '+' : ''} registradas
            </span>
          </div>
        </div>
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-2xl font-black">
              {adherencia7d.esperadas > 0
                ? `Cumplimiento (7d): ${adherencia7d.porcentaje}%`
                : tomasTomadas > 0
                ? 'Cumplimiento: 100%'
                : 'Sin registros aún'}
            </h2>
            <p className="text-xs text-emerald-100 mt-1">
              {adherencia7d.esperadas > 0
                ? `${adherencia7d.tomadas} de ${adherencia7d.esperadas} dosis confirmadas en los últimos 7 días.`
                : 'Registro cronológico organizado por fecha con restitución automática de inventario.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResumenAbierto(true)}
            className="h-10 px-3.5 rounded-2xl bg-white text-emerald-800 hover:bg-emerald-50 font-black text-xs shadow-sm flex items-center gap-1.5 transition active:scale-95 shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span>Resumen Médico</span>
          </button>
        </div>
      </div>

      <AlertBanner tipo={aviso?.tipo} mensaje={aviso?.mensaje} />

      {medicamentos.some(m => m.activo) && (
        <ResumenAdherenciaSemana
          resumenSemana={resumenSemana}
          diaSeleccionado={diaSeleccionado}
          onSeleccionarDia={(clave) => {
            setDiaSeleccionado(clave);
            setFiltroRango(clave === hoyStr ? 'hoy' : 'semana');
            if (clave) {
              setDiasColapsados(prev => ({ ...prev, [clave]: false }));
            }
          }}
        />
      )}

      {diaSeleccionado && diaSeleccionado !== hoyStr && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs">
          <span className="font-bold text-emerald-900 dark:text-emerald-200">
            Mostrando: {obtenerEtiquetaDia(diaSeleccionado).titulo}
          </span>
          <button
            type="button"
            onClick={() => {
              setDiaSeleccionado(hoyStr);
              setFiltroRango('hoy');
            }}
            className="px-2.5 py-1 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-[11px] transition active:scale-95"
          >
            Volver a Hoy
          </button>
        </div>
      )}

      {/* Filtros Rápidos */}
      <div className="space-y-2.5">
        <SearchBarInput
          value={busqueda}
          onChange={setBusqueda}
          placeholder="Buscar medicamento..."
          ariaLabel="Buscar en historial"
          focusRingClass="focus:ring-emerald-500"
        />
        <div className="grid grid-cols-3 gap-1.5 bg-white dark:bg-slate-800 p-1 rounded-2xl border border-slate-300 dark:border-slate-700">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'hoy', label: 'Hoy' },
            { id: 'semana', label: 'Últimos 7 días' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFiltroRango(tab.id);
                setDiaSeleccionado(tab.id === 'hoy' ? hoyStr : null);
              }}
              className={`min-h-9 h-auto py-1.5 px-1.5 rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition ${
                filtroRango === tab.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={filtroMedId}
            aria-label="Filtrar por medicamento"
            onChange={(e) => setFiltroMedId(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <option value="todos">Todos los medicamentos ({medicamentos.length})</option>
            {medicamentos.map(med => (
              <option key={med.id} value={String(med.id)}>{med.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      {diasClavesOrdenadas.length === 0 ? (
        <div className="p-8 bg-white dark:bg-slate-800 rounded-3xl border border-slate-300 dark:border-slate-700 text-center text-sm text-slate-500">
          No hay registros para este filtro. Las tomas marcadas en "Hoy" aparecerán aquí día por día.
        </div>
      ) : (
        <div className="space-y-4">
          {diasVisibles.map((fechaClave) => (
            <TarjetaDiaHistorial
              key={fechaClave}
              fechaClave={fechaClave}
              etiqueta={obtenerEtiquetaDia(fechaClave)}
              itemsDelDia={gruposPorDia[fechaClave] || []}
              faltantesDia={faltantesPorDia[fechaClave] || []}
              colapsado={Boolean(diasColapsados[fechaClave])}
              procesandoFaltante={procesandoFaltante}
              onToggleDia={toggleDia}
              onDeshacerToma={handleDeshacerToma}
              onConfirmarFaltante={handleConfirmarFaltante}
              onMarcarNoTomadoFaltante={handleMarcarNoTomadoFaltante}
            />
          ))}
          {diasClavesOrdenadas.length > limiteDias ? (
            <button
              type="button"
              onClick={() => setLimiteDias(prev => prev + DIAS_POR_PAGINA)}
              className="w-full py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-sky-700 dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              Mostrar días anteriores ({diasClavesOrdenadas.length - limiteDias} restantes)
            </button>
          ) : (
            totalHistorialBD !== null &&
            totalHistorialBD > historial.length &&
            typeof onCargarTodoHistorial === 'function' && (
              <button
                type="button"
                onClick={onCargarTodoHistorial}
                className="w-full py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                Cargar historial completo ({totalHistorialBD - historial.length} registros antiguos más)
              </button>
            )
          )}
        </div>
      )}

      {historial.length > 0 && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ¿Necesitas reiniciar tu registro?
          </span>
          <button
            type="button"
            onClick={() => setConfirmVaciar(true)}
            className="text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 font-bold flex items-center gap-1.5 px-3 py-2 rounded-xl transition border border-red-200 dark:border-red-900/50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Vaciar historial y restituir stock</span>
          </button>
        </div>
      )}

      <ConfirmDialog
        abierto={confirmVaciar}
        titulo="Vaciar Historial"
        mensaje="¿Deseas vaciar el historial de tomas? Las unidades marcadas como tomadas volverán al stock de tus medicamentos."
        textoConfirmar="Sí, vaciar y restituir"
        peligroso
        onConfirmar={ejecutarVaciarHistorial}
        onCancelar={() => setConfirmVaciar(false)}
      />
      </div>

      <Suspense fallback={null}>
        <ResumenMedicoDialog
          abierto={resumenAbierto}
          paciente={paciente}
          medicamentos={medicamentos}
          estaOnline={estaOnline}
          onCerrar={() => setResumenAbierto(false)}
        />
      </Suspense>
    </div>
  );
}
