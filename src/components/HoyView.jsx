import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { calcularTomasDelDia, obtenerProximaFechaToma, formatearFechaLocalISO } from '../utils/timeUtils';
import { registrarBackHandler } from '../utils/backNavigation';
import { agruparTomasPorFranja, obtenerFranjaActualPorHora, FRANJAS_MAPA, calcularAtrasoToma } from '../utils/horariosPlan';
import { calcularTomasPendientesDia, obtenerHorasEfectivasMed, esEstadoNoTomado } from '../utils/adherenciaUtils';
import { registrarTomaEnBD, registrarNoTomadoEnBD, deshacerTomaEnBD, cargarRecetaEjemploDemo } from '../db/operaciones';
import { AlertBanner } from './FeedbackUI';
import { SelectorProximosDias, ListaNoTocanEnDia } from './AgendaProximosDias';
import {
  HoyHeroPlan,
  HoySinMedicamentosCard,
  BannerPermisoAlarmas,
  BannerPendientesAyer,
  BannerTomasAtrasadas,
  BannerFichaSOSVacia,
  SelectorModoVistaHoy
} from './HoyHeroPlan';
import FranjasHoyLista from './FranjasHoyLista';
import { obtenerTextoDiasRestantes } from './TarjetaMedicamentoHoy';

export default function HoyView({
  medicamentos = [],
  historial = [],
  paciente = null,
  modoGrande = false,
  reducirMovimiento = false,
  estadoPermisoAlarmas = null,
  onSolicitarPermisoAlarmas,
  onAbrirAjusteExactoAlarmas,
  onIrAMedicamentos,
  onIrAHistorial,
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

  useEffect(() => {
    if (diaOffset === 0) return undefined;
    return registrarBackHandler(() => {
      setDiaOffset(0);
      return true;
    });
  }, [diaOffset]);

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
        const estaTomada = registroHistorial?.estado === 'tomado';
        const estaNoTomada = esEstadoNoTomado(registroHistorial?.estado);
        return {
          ...toma,
          medicamento: med,
          estaTomada,
          estaNoTomada,
          estaResuelta: estaTomada || estaNoTomada,
          registroHistorial
        };
      });
      grupos.push({ medicamento: med, tomas: items });
    });
    return { gruposMedicamentos: grupos, noTocanEnDia: noTocan };
  }, [activos, historialPorToma, fechaSeleccionada]);

  const { todasLasTomas, tomasPendientes, tomasCompletadas, porcentajeHoy } = useMemo(() => {
    const todas = gruposMedicamentos.flatMap(g => g.tomas);
    const pendientes = todas.filter(t => !t.estaResuelta);
    const resueltas = todas.filter(t => t.estaResuelta);
    const confirmadas = todas.filter(t => t.estaTomada);
    const porcentaje = todas.length > 0 ? Math.round((confirmadas.length / todas.length) * 100) : 0;
    return {
      todasLasTomas: todas,
      tomasPendientes: pendientes,
      tomasCompletadas: resueltas,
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

  const handleMarcarNoTomado = useCallback(async (toma, motivo = '') => {
    if (!esHoy || toma.estaResuelta) return;
    try {
      setErrorBanner('');
      await registrarNoTomadoEnBD(toma, motivo, new Date().toISOString());
      await onRecargarDatos();
    } catch {
      setErrorBanner('No se pudo registrar como no tomada.');
    }
  }, [esHoy, onRecargarDatos]);

  const toggleDetalle = useCallback(
    (medId) => setDetallesAbiertos(prev => ({ ...prev, [medId]: !prev[medId] })),
    []
  );

  const {
    gruposPendientes,
    gruposCompletados,
    franjasVisibles,
    itemsCompletadosFranjas,
    tomasRezagadas,
    tomasPendientesAyer
  } = useMemo(() => {
    const gPend = esHoy ? gruposMedicamentos.filter(g => g.tomas.some(t => !t.estaResuelta)) : gruposMedicamentos;
    const gComp = esHoy ? gruposMedicamentos.filter(g => g.tomas.every(t => t.estaResuelta)) : [];
    const fVis = tieneHorariosOrganizados
      ? franjasAgrupadas
          .map(f => ({
            ...f,
            itemsVisibles: esHoy ? f.items.filter(i => !i.toma.estaResuelta) : f.items
          }))
          .filter(f => f.itemsVisibles.length > 0)
      : [];
    const iComp = esHoy && tieneHorariosOrganizados
      ? franjasAgrupadas.flatMap(f => f.items.filter(i => i.toma.estaResuelta))
      : [];
    const atrasadasPorHora = esHoy
      ? tomasPendientes.filter(t => {
          const horas = obtenerHorasEfectivasMed(t.medicamento);
          const idx = Math.max(0, (t.indiceToma || 1) - 1);
          const h = horas[idx] || horas[0] || '';
          return Boolean(calcularAtrasoToma(h, hoy));
        }).length
      : 0;
    const rezagadasPorFranja = esHoy
      ? fVis
          .filter(f => f.id !== 'durante_dia' && f.orden < ordenActual)
          .reduce((acc, f) => acc + f.itemsVisibles.length, 0)
      : 0;
    const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1, 12, 0, 0);
    const pendientesAyer = esHoy ? calcularTomasPendientesDia(activos, historial, ayer) : [];
    return {
      gruposPendientes: gPend,
      gruposCompletados: gComp,
      franjasVisibles: fVis,
      itemsCompletadosFranjas: iComp,
      tomasRezagadas: Math.max(atrasadasPorHora, rezagadasPorFranja),
      tomasPendientesAyer: pendientesAyer
    };
  }, [esHoy, gruposMedicamentos, tieneHorariosOrganizados, franjasAgrupadas, ordenActual, tomasPendientes, activos, historial, hoy]);

  const franjaActualVisible = esHoy
    ? franjasVisibles.find(f => f.id === franjaActualId) || null
    : null;

  const irAFranjaActual = useCallback(() => {
    if (!franjaActualVisible) return;
    const el = document.getElementById(`franja-${franjaActualVisible.id}`);
    el?.scrollIntoView({ behavior: reducirMovimiento ? 'auto' : 'smooth', block: 'start' });
  }, [franjaActualVisible, reducirMovimiento]);

  const toggleCompletadas = useCallback(() => setVerCompletadas(prev => !prev), []);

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

      <BannerFichaSOSVacia visible={!paciente} onIrAPerfil={onIrAPerfil} />

      <AlertBanner tipo="error" mensaje={errorBanner} />

      <BannerPermisoAlarmas
        hayMedicamentosActivos={activos.length > 0}
        estadoPermisoAlarmas={estadoPermisoAlarmas}
        onSolicitarPermiso={onSolicitarPermisoAlarmas}
        onAbrirAjusteExacto={onAbrirAjusteExactoAlarmas}
      />

      {esHoy && <BannerPendientesAyer pendientes={tomasPendientesAyer} onIrAHistorial={onIrAHistorial} />}

      {activos.length === 0 && (
        <HoySinMedicamentosCard
          onIrAMedicamentos={onIrAMedicamentos}
          onCargarDemo={handleCargarDemo}
          cargandoDemo={cargandoDemo}
        />
      )}

      {gruposMedicamentos.length > 0 && (
        <div className="space-y-4">
          <SelectorModoVistaHoy
            vistaCompacta={vistaCompacta}
            onToggleVista={toggleVistaCompacta}
            esHoy={esHoy}
            pendientesCount={tomasPendientes.length}
          />

          {esHoy && <BannerTomasAtrasadas cantidad={tomasRezagadas} />}

          <FranjasHoyLista
            hoy={hoy}
            esHoy={esHoy}
            modoGrande={modoGrande}
            vistaCompacta={vistaCompacta}
            tieneHorariosOrganizados={tieneHorariosOrganizados}
            franjasVisibles={franjasVisibles}
            franjaActualId={franjaActualId}
            ordenActual={ordenActual}
            itemsCompletadosFranjas={itemsCompletadosFranjas}
            gruposMedicamentos={gruposMedicamentos}
            gruposPendientes={gruposPendientes}
            gruposCompletados={gruposCompletados}
            tomasCompletadasCount={tomasCompletadas.length}
            verCompletadas={verCompletadas}
            onToggleCompletadas={toggleCompletadas}
            detallesAbiertos={detallesAbiertos}
            procesandoToma={procesandoToma}
            diasRestantesPorMed={diasRestantesPorMed}
            onToggleDetalle={toggleDetalle}
            onMarcarTomado={handleMarcarTomado}
            onDeshacerToma={handleDeshacerToma}
            onMarcarNoTomado={handleMarcarNoTomado}
          />
        </div>
      )}

      <ListaNoTocanEnDia noTocanEnDia={noTocanEnDia} esHoy={esHoy} />
    </div>
  );
}
