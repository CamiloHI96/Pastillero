import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  UserCheck, LayoutGrid, ListChecks, Clock
} from 'lucide-react';
import { calcularTomasDelDia, obtenerProximaFechaToma, formatearFechaLocalISO } from '../utils/timeUtils';
import { agruparTomasPorFranja, obtenerFranjaActualPorHora, FRANJAS_MAPA } from '../utils/horariosPlan';
import { registrarTomaEnBD, deshacerTomaEnBD, cargarRecetaEjemploDemo } from '../db/operaciones';
import { AlertBanner } from './FeedbackUI';
import { SelectorProximosDias, ListaNoTocanEnDia } from './AgendaProximosDias';
import { HoyHeroPlan, SeccionCompletadasHoy, HoySinMedicamentosCard, ItemFranjaHoy } from './HoyHeroPlan';
import TarjetaMedicamentoHoy, { obtenerTextoDiasRestantes } from './TarjetaMedicamentoHoy';

export default function HoyView({
  medicamentos = [],
  historial = [],
  paciente = null,
  modoGrande = false,
  reducirMovimiento = false,
  onIrAMedicamentos,
  onIrAPerfil,
  onRecargarDatos
}) {
  const [procesandoToma, setProcesandoToma] = useState(null);
  const [diaOffset, setDiaOffset] = useState(0);
  const [vistaCompacta, setVistaCompacta] = useState(() => localStorage.getItem('pastillero_hoy_compacto') === 'true');
  const [detallesAbiertos, setDetallesAbiertos] = useState({});
  const [verCompletadas, setVerCompletadas] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [cargandoDemo, setCargandoDemo] = useState(false);
  const [diaHoyKey, setDiaHoyKey] = useState(() => formatearFechaLocalISO());

  useEffect(() => {
    const revisarMedianoche = () => {
      const actual = formatearFechaLocalISO();
      setDiaHoyKey(prev => (prev === actual ? prev : actual));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') revisarMedianoche();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const id = setInterval(revisarMedianoche, 60000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(id);
    };
  }, []);

  const toggleVistaCompacta = (compacto) => {
    setVistaCompacta(compacto);
    localStorage.setItem('pastillero_hoy_compacto', compacto ? 'true' : 'false');
  };

  const activos = useMemo(() => medicamentos.filter(m => m.activo), [medicamentos]);
  const hoy = useMemo(() => {
    const [anio, mes, dia] = diaHoyKey.split('-').map(Number);
    const ahora = new Date();
    return new Date(anio, (mes || 1) - 1, dia || 1, ahora.getHours(), ahora.getMinutes(), 0, 0);
  }, [diaHoyKey]);
  const esHoy = diaOffset === 0;
  const fechaSeleccionada = useMemo(
    () => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + diaOffset, 12, 0, 0),
    [hoy, diaOffset]
  );

  const diasRestantesPorMed = useMemo(() => {
    const mapa = new Map();
    for (const med of activos) {
      mapa.set(med.id, obtenerTextoDiasRestantes(med));
    }
    return mapa;
  }, [activos]);

  const historialPorToma = useMemo(() => {
    const mapa = new Map();
    for (const h of historial) {
      if (h?.medicamentoId != null && h?.horaProgramada) {
        mapa.set(`${h.medicamentoId}_${h.horaProgramada}`, h);
      }
    }
    return mapa;
  }, [historial]);

  const { gruposMedicamentos, noTocanEnDia } = useMemo(() => {
    const grupos = [];
    const noTocan = [];
    activos.forEach(med => {
      const tomasMed = calcularTomasDelDia(med, fechaSeleccionada);
      if (tomasMed.length === 0) {
        noTocan.push({ med, proxima: obtenerProximaFechaToma(med, fechaSeleccionada) });
        return;
      }
      const items = tomasMed.map(toma => {
        const registroHistorial = historialPorToma.get(`${med.id}_${toma.horaProgramadaId}`);
        return {
          ...toma,
          medicamento: med,
          estaTomada: registroHistorial?.estado === 'tomado',
          registroHistorial
        };
      });
      grupos.push({ medicamento: med, tomas: items });
    });
    return { gruposMedicamentos: grupos, noTocanEnDia: noTocan };
  }, [activos, historialPorToma, fechaSeleccionada]);

  const { todasLasTomas, tomasPendientes, tomasCompletadas, porcentajeHoy } = useMemo(() => {
    const todas = gruposMedicamentos.flatMap(g => g.tomas);
    const pendientes = todas.filter(t => !t.estaTomada);
    const completas = todas.filter(t => t.estaTomada);
    const porcentaje = todas.length > 0 ? Math.round((completas.length / todas.length) * 100) : 0;
    return {
      todasLasTomas: todas,
      tomasPendientes: pendientes,
      tomasCompletadas: completas,
      porcentajeHoy: porcentaje
    };
  }, [gruposMedicamentos]);

  const franjasAgrupadas = useMemo(() => agruparTomasPorFranja(gruposMedicamentos), [gruposMedicamentos]);
  const tieneHorariosOrganizados = franjasAgrupadas.some(f => f.id !== 'durante_dia');
  const franjaActualId = obtenerFranjaActualPorHora(hoy);
  const ordenActual = FRANJAS_MAPA[franjaActualId]?.orden || 0;

  const procesandoRef = useRef(null);

  const handleMarcarTomado = useCallback(async (toma) => {
    const tomaKey = `${toma.medicamento.id}_${toma.horaProgramadaId}`;
    if (!esHoy || procesandoRef.current === tomaKey || toma.estaTomada) return;
    try {
      procesandoRef.current = tomaKey;
      setProcesandoToma(tomaKey);
      setErrorBanner('');
      await registrarTomaEnBD(toma, new Date().toISOString());
      if (!reducirMovimiento && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }
      await onRecargarDatos();
    } catch (error) {
      console.error('[Pastillero] Error al registrar toma:', error);
      setErrorBanner('No se pudo guardar la toma. Inténtalo nuevamente.');
    } finally {
      procesandoRef.current = null;
      setProcesandoToma(null);
    }
  }, [esHoy, reducirMovimiento, onRecargarDatos]);

  const handleDeshacerToma = useCallback(async (toma) => {
    if (!toma.registroHistorial?.id) return;
    try {
      await deshacerTomaEnBD(toma.registroHistorial, toma.medicamento.cantidadPorToma, 'TOMA_DESHECHA');
      await onRecargarDatos();
    } catch (error) {
      console.error('[Pastillero] Error al deshacer toma:', error);
      setErrorBanner('Error al deshacer la toma.');
    }
  }, [onRecargarDatos]);

  const toggleDetalle = useCallback(
    (medId) => setDetallesAbiertos(prev => ({ ...prev, [medId]: !prev[medId] })),
    []
  );

  const {
    gruposPendientes,
    gruposCompletados,
    franjasVisibles,
    itemsCompletadosFranjas,
    tomasRezagadas
  } = useMemo(() => {
    const gPend = esHoy ? gruposMedicamentos.filter(g => g.tomas.some(t => !t.estaTomada)) : gruposMedicamentos;
    const gComp = esHoy ? gruposMedicamentos.filter(g => g.tomas.every(t => t.estaTomada)) : [];
    const fVis = tieneHorariosOrganizados
      ? franjasAgrupadas
          .map(f => ({
            ...f,
            itemsVisibles: esHoy ? f.items.filter(i => !i.toma.estaTomada) : f.items
          }))
          .filter(f => f.itemsVisibles.length > 0)
      : [];
    const iComp = esHoy && tieneHorariosOrganizados
      ? franjasAgrupadas.flatMap(f => f.items.filter(i => i.toma.estaTomada))
      : [];
    const rezagadas = esHoy
      ? fVis
          .filter(f => f.id !== 'durante_dia' && f.orden < ordenActual)
          .reduce((acc, f) => acc + f.itemsVisibles.length, 0)
      : 0;
    return {
      gruposPendientes: gPend,
      gruposCompletados: gComp,
      franjasVisibles: fVis,
      itemsCompletadosFranjas: iComp,
      tomasRezagadas: rezagadas
    };
  }, [esHoy, gruposMedicamentos, tieneHorariosOrganizados, franjasAgrupadas, ordenActual]);

  const franjaActualVisible = esHoy
    ? franjasVisibles.find(f => f.id === franjaActualId) || null
    : null;

  const irAFranjaActual = useCallback(() => {
    if (!franjaActualVisible) return;
    const el = document.getElementById(`franja-${franjaActualVisible.id}`);
    el?.scrollIntoView({ behavior: reducirMovimiento ? 'auto' : 'smooth', block: 'start' });
  }, [franjaActualVisible, reducirMovimiento]);

  const handleCargarDemo = useCallback(async () => {
    if (cargandoDemo) return;
    try {
      setCargandoDemo(true);
      setErrorBanner('');
      await cargarRecetaEjemploDemo();
      await onRecargarDatos();
    } catch (error) {
      console.error('[Pastillero] Error cargando receta ejemplo:', error);
      setErrorBanner('No se pudo cargar la receta de ejemplo.');
    } finally {
      setCargandoDemo(false);
    }
  }, [cargandoDemo, onRecargarDatos]);

  const renderItemFranja = (item, keyPrefix = '') => (
    <ItemFranjaHoy
      key={`${keyPrefix}${item.medicamento.id}_${item.toma.horaProgramadaId}`}
      item={item}
      vistaCompacta={vistaCompacta}
      esHoy={esHoy}
      modoGrande={modoGrande}
      detalleVisible={Boolean(detallesAbiertos[item.medicamento.id])}
      procesandoToma={procesandoToma}
      textoDiasRestantes={diasRestantesPorMed.get(item.medicamento.id) ?? ''}
      onToggleDetalle={toggleDetalle}
      onMarcarTomado={handleMarcarTomado}
      onDeshacerToma={handleDeshacerToma}
    />
  );

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      <HoyHeroPlan
        fechaSeleccionada={fechaSeleccionada}
        esHoy={esHoy}
        modoGrande={modoGrande}
        tomasCompletadasCount={tomasCompletadas.length}
        tomasPendientesCount={tomasPendientes.length}
        todasLasTomasCount={todasLasTomas.length}
        gruposMedicamentosCount={gruposMedicamentos.length}
        porcentajeHoy={porcentajeHoy}
        franjaActualLabel={franjaActualVisible?.label || ''}
        onIrAFranjaActual={franjaActualVisible ? irAFranjaActual : null}
      />

      <SelectorProximosDias hoy={hoy} activos={activos} diaOffset={diaOffset} onSeleccionarDia={setDiaOffset} />

      {!paciente && (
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
      )}

      <AlertBanner tipo="error" mensaje={errorBanner} />

      {activos.length === 0 && (
        <HoySinMedicamentosCard
          onIrAMedicamentos={onIrAMedicamentos}
          onCargarDemo={handleCargarDemo}
          cargandoDemo={cargandoDemo}
        />
      )}

      {gruposMedicamentos.length > 0 && (
        <div className="space-y-4">
          {/* Selector de vista Tarjetas vs Lista rápida */}
          <div className="bg-white dark:bg-slate-800/90 p-3 rounded-2xl border border-slate-300 dark:border-slate-700 flex items-center justify-between gap-2 flex-wrap shadow-sm">
            <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => toggleVistaCompacta(false)}
                className={`min-h-10 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition ${!vistaCompacta ? 'bg-white dark:bg-slate-800 text-sky-600 shadow-sm' : 'text-slate-500'}`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Tarjetas</span>
              </button>
              <button
                type="button"
                onClick={() => toggleVistaCompacta(true)}
                className={`min-h-10 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition ${vistaCompacta ? 'bg-white dark:bg-slate-800 text-sky-600 shadow-sm' : 'text-slate-500'}`}
              >
                <ListChecks className="w-4 h-4" />
                <span>Lista rápida</span>
              </button>
            </div>

            {esHoy && (
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 px-2">
                {tomasPendientes.length === 0
                  ? '¡Todo tomado hoy!'
                  : `${tomasPendientes.length} ${tomasPendientes.length === 1 ? 'toma pendiente' : 'tomas pendientes'}`}
              </span>
            )}
          </div>

          {tieneHorariosOrganizados ? (
            <div className="space-y-5">
              {esHoy && tomasRezagadas > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 text-xs flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span className="leading-snug">
                    <strong>{tomasRezagadas === 1 ? '1 toma pendiente de una franja anterior.' : `${tomasRezagadas} tomas pendientes de franjas anteriores.`}</strong>{' '}
                    Tómala en cuanto puedas o verifica con tu horario antes de la siguiente dosis.
                  </span>
                </div>
              )}

              {franjasVisibles.map((franja) => {
                const pendientesFranja = franja.itemsVisibles.length;
                const totalFranja = franja.items.length;
                const hechasFranja = totalFranja - pendientesFranja;
                const esActual = esHoy && franja.id === franjaActualId;
                const esRezagada = esHoy && franja.id !== 'durante_dia' && franja.orden < ordenActual;

                return (
                  <section key={franja.id} id={`franja-${franja.id}`} className="space-y-3 scroll-mt-24">
                    <div className={`p-4 sm:p-5 rounded-3xl border flex items-center justify-between gap-3 ${
                      esActual
                        ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 dark:border-sky-700 shadow-sm'
                        : esRezagada
                        ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800/70 shadow-sm'
                        : 'bg-white dark:bg-slate-800/80 border-slate-300 dark:border-slate-700'
                    }`}>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-2xl leading-none">{franja.emoji}</span>
                          <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-tight">
                            {franja.label}
                          </h3>
                          {esActual && (
                            <span className="text-xs font-black uppercase px-2.5 py-0.5 rounded-full bg-sky-600 text-white">
                              Ahora
                            </span>
                          )}
                          {esRezagada && (
                            <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-500 text-white">
                              Pendiente desde {franja.label}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          {franja.sub}
                        </p>
                      </div>

                      <span className="text-xs sm:text-sm font-black px-3 py-1.5 rounded-2xl shrink-0 border bg-slate-100 dark:bg-slate-700/80 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600">
                        {esHoy ? `${pendientesFranja} ${pendientesFranja === 1 ? 'pendiente' : 'pendientes'}` : `${totalFranja} ${totalFranja === 1 ? 'toma' : 'tomas'}`}
                        {esHoy && hechasFranja > 0 ? ` (${hechasFranja}/${totalFranja})` : ''}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {franja.itemsVisibles.map((item) => renderItemFranja(item, 'pend_'))}
                    </div>
                  </section>
                );
              })}

              {esHoy && (
                <SeccionCompletadasHoy
                  total={itemsCompletadosFranjas.length}
                  abierta={verCompletadas}
                  onToggle={() => setVerCompletadas(prev => !prev)}
                >
                  {itemsCompletadosFranjas.map((item) => renderItemFranja(item, 'done_'))}
                </SeccionCompletadasHoy>
              )}
            </div>
          ) : vistaCompacta ? (
            <div className="space-y-2.5">
              {gruposMedicamentos.flatMap(g =>
                g.tomas
                  .map((toma, idx) => ({ medicamento: g.medicamento, toma, idxEnMed: idx, totalMed: g.tomas.length }))
                  .filter(item => !esHoy || !item.toma.estaTomada)
              ).map(item => renderItemFranja(item, 'flat_'))}

              {esHoy && (
                <SeccionCompletadasHoy
                  total={tomasCompletadas.length}
                  abierta={verCompletadas}
                  onToggle={() => setVerCompletadas(prev => !prev)}
                >
                  {gruposMedicamentos.flatMap(g =>
                    g.tomas
                      .map((toma, idx) => ({ medicamento: g.medicamento, toma, idxEnMed: idx, totalMed: g.tomas.length }))
                      .filter(item => item.toma.estaTomada)
                  ).map(item => renderItemFranja(item, 'flat_done_'))}
                </SeccionCompletadasHoy>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {gruposPendientes.map(g => (
                <TarjetaMedicamentoHoy
                  key={g.medicamento.id}
                  medicamento={g.medicamento}
                  tomas={g.tomas}
                  headingLevel="h3"
                  textoDiasRestantes={diasRestantesPorMed.get(g.medicamento.id) ?? ''}
                  esHoy={esHoy}
                  modoGrande={modoGrande}
                  detalleVisible={Boolean(detallesAbiertos[g.medicamento.id])}
                  procesandoToma={procesandoToma}
                  onToggleDetalle={toggleDetalle}
                  onMarcarTomado={handleMarcarTomado}
                  onDeshacerToma={handleDeshacerToma}
                />
              ))}

              {gruposCompletados.length > 0 && (
                gruposPendientes.length > 0 ? (
                  <SeccionCompletadasHoy
                    total={gruposCompletados.length}
                    abierta={verCompletadas}
                    onToggle={() => setVerCompletadas(prev => !prev)}
                  >
                    {gruposCompletados.map(g => (
                      <TarjetaMedicamentoHoy
                        key={g.medicamento.id}
                        medicamento={g.medicamento}
                        tomas={g.tomas}
                        headingLevel="h3"
                        textoDiasRestantes={diasRestantesPorMed.get(g.medicamento.id) ?? ''}
                        esHoy={esHoy}
                        modoGrande={modoGrande}
                        detalleVisible={Boolean(detallesAbiertos[g.medicamento.id])}
                        procesandoToma={procesandoToma}
                        onToggleDetalle={toggleDetalle}
                        onMarcarTomado={handleMarcarTomado}
                        onDeshacerToma={handleDeshacerToma}
                      />
                    ))}
                  </SeccionCompletadasHoy>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    {gruposCompletados.map(g => (
                      <TarjetaMedicamentoHoy
                        key={g.medicamento.id}
                        medicamento={g.medicamento}
                        tomas={g.tomas}
                        headingLevel="h3"
                        textoDiasRestantes={diasRestantesPorMed.get(g.medicamento.id) ?? ''}
                        esHoy={esHoy}
                        modoGrande={modoGrande}
                        detalleVisible={Boolean(detallesAbiertos[g.medicamento.id])}
                        procesandoToma={procesandoToma}
                        onToggleDetalle={toggleDetalle}
                        onMarcarTomado={handleMarcarTomado}
                        onDeshacerToma={handleDeshacerToma}
                      />
                    ))}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}

      <ListaNoTocanEnDia noTocanEnDia={noTocanEnDia} esHoy={esHoy} />
    </div>
  );
}
