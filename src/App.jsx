import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import Header from './components/Header';
import SOSModal from './components/SOSModal';
import HoyView from './components/HoyView';
import Navigation from './components/Navigation';
import PinLockScreen from './components/PinLockScreen';
import PermisosAlarmasDialog from './components/PermisosAlarmasDialog';
import SkeletonPastillero, { SkeletonContenidoVista } from './components/SkeletonPastillero';
import { ErrorBoundaryVista } from './components/FeedbackUI';
import { obtenerTemaGuardado, aplicarTema, alternarTemaRapido } from './utils/theme';
import { leerPreferenciasAccesibilidad, aplicarAccesibilidadDOM, limpiarAlmacenamientoApp } from './utils/accessibility';
import { borrarTodaLaBaseLocal } from './db/repositorio';
import { useEstadoRed } from './utils/network';
import { registrarLog } from './utils/logger';
import { registrarBackHandler } from './utils/backNavigation';
import { formatearFechaLocalISO } from './utils/timeUtils';
import { usePastilleroSession } from './utils/usePastilleroSession';
import { esPlataformaNativa } from './platform/entorno';

const MedicamentosView = lazy(() => import('./components/MedicamentosView'));
const HistorialView = lazy(() => import('./components/HistorialView'));
const PerfilView = lazy(() => import('./components/PerfilView'));
const RegistroInicial = lazy(() => import('./components/RegistroInicial'));

export default function App() {
  const [tabActiva, setTabActiva] = useState('hoy');
  const [diaHistorialInicial, setDiaHistorialInicial] = useState(null);
  const [sosAbierto, setSosAbierto] = useState(false);
  const estaOnline = useEstadoRed();
  
  // Tema Visual (Claro / Oscuro / Auto)
  const [tema, setTema] = useState(() => {
    const guardado = obtenerTemaGuardado();
    if (typeof document !== 'undefined') aplicarTema(guardado);
    return guardado;
  });
  const [esOscuro, setEsOscuro] = useState(false);

  const [accesibilidad, setAccesibilidad] = useState(() => leerPreferenciasAccesibilidad());
  const modoGrande = accesibilidad.modoGrande;
  const {
    paciente,
    medicamentos,
    medicamentosActivos,
    historial,
    totalHistorialBD,
    cortinaPrivacidad,
    cargando,
    tienePin,
    integridadPinRota,
    desbloqueado,
    registroOmitido,
    setRegistroOmitido,
    hayStockBajo,
    estadoPermisoAlarmas,
    mostrarAsistentePermisosAlarmas,
    cerrarAsistentePermisosAlarmas,
    handleSolicitarPermisoAlarmas,
    handleAbrirAjusteExactoAlarmas,
    cargarDatos,
    recargarTomasYStock,
    handleCargarTodoHistorial,
    handleDesbloquear,
    handleBloquearApp,
    handleOmitirRegistro,
    handleRestablecerApp
  } = usePastilleroSession({ setTabActiva, setSosAbierto, setAccesibilidad });

  useEffect(() => {
    aplicarAccesibilidadDOM(accesibilidad);
  }, [accesibilidad]);

  const handleCambiarAccesibilidad = (clave, activo) => {
    const etiquetas = {
      modoGrande: 'Modo Letra Grande',
      altoContraste: 'Alto Contraste',
      reducirMovimiento: 'Reducir Animaciones'
    };
    registrarLog('SISTEMA', 'ACCESIBILIDAD_CAMBIADA', `${etiquetas[clave] || clave}: ${activo ? 'Activado' : 'Desactivado'}`);
    setAccesibilidad(prev => ({ ...prev, [clave]: activo }));
  };

  // Sincronizar tema visual
  useEffect(() => {
    const oscuro = aplicarTema(tema);
    setEsOscuro(oscuro);

    // Escuchar cambios del sistema operativo si está en modo 'auto'
    if (tema === 'auto' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = (e) => {
        aplicarTema('auto');
        setEsOscuro(e.matches);
      };
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [tema]);

  const handleAlternarTema = () => {
    const nuevo = alternarTemaRapido(tema);
    registrarLog('SISTEMA', 'TEMA_CAMBIADO', `Tema cambiado rápidamente a ${nuevo}`);
    setTema(nuevo);
  };

  const handleCambiarTema = (nuevoTema) => {
    setTema(nuevoTema);
    const oscuro = aplicarTema(nuevoTema);
    setEsOscuro(oscuro);
    registrarLog('SISTEMA', 'TEMA_CAMBIADO', `Preferencia de tema: ${nuevoTema}`);
  };

  const ingresoRegistradoRef = useRef(false);
  const redAnteriorRef = useRef(estaOnline);

  // Registrar apertura inicial de la app
  useEffect(() => {
    if (cargando || ingresoRegistradoRef.current) return;
    ingresoRegistradoRef.current = true;
    registrarLog(
      'SISTEMA',
      'APP_ABIERTA',
      `Ingreso (${esPlataformaNativa() ? 'Nativo' : 'Web'}) · Red: ${estaOnline ? 'Online' : 'Offline'} · ${paciente ? 'Con perfil' : 'Sin perfil'} · PIN: ${tienePin ? 'Sí' : 'No'}`
    );
  }, [cargando, estaOnline, paciente, tienePin]);

  // Registrar cambios de conectividad en vivo
  useEffect(() => {
    if (redAnteriorRef.current === estaOnline) return;
    redAnteriorRef.current = estaOnline;
    registrarLog('RED', estaOnline ? 'CONEXION_RESTABLECIDA' : 'CONEXION_PERDIDA', estaOnline ? 'Dispositivo conectado a internet' : 'Modo sin conexión activo');
  }, [estaOnline]);

  // Registrar paso a segundo plano, retorno y hora de salida real de la app
  useEffect(() => {
    const handleVisibilityApp = () => {
      registrarLog('SISTEMA', document.hidden ? 'APP_SEGUNDO_PLANO' : 'APP_REANUDADA', document.hidden ? 'Aplicación minimizada o en segundo plano' : 'Aplicación volvió a primer plano');
    };
    const handlePageHide = () => {
      registrarLog('SISTEMA', 'APP_SALIDA', 'Cierre o salida de la aplicación');
    };
    document.addEventListener('visibilitychange', handleVisibilityApp);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityApp);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  const abrirFichaSOS = (origen = 'App activa') => {
    registrarLog('SOS', 'FICHA_SOS_ABIERTA', `Origen: ${origen}`);
    setSosAbierto(true);
  };

  const cambiarTab = (nuevaTab, diaHistorial = null) => {
    setDiaHistorialInicial(nuevaTab === 'historial' ? diaHistorial : null);
    if (nuevaTab === tabActiva) return;
    if (
      !accesibilidad.reducirMovimiento &&
      typeof document !== 'undefined' &&
      typeof document.startViewTransition === 'function'
    ) {
      document.startViewTransition(() => setTabActiva(nuevaTab));
    } else {
      setTabActiva(nuevaTab);
    }
  };

  useEffect(() => {
    if (cargando || (!paciente && !tienePin && !registroOmitido)) return undefined;
    return registrarBackHandler(() => {
      if (sosAbierto) {
        setSosAbierto(false);
        return true;
      }
      if (tabActiva !== 'hoy') {
        setDiaHistorialInicial(null);
        setTabActiva('hoy');
        return true;
      }
      return false;
    });
  }, [cargando, paciente, tienePin, registroOmitido, sosAbierto, tabActiva]);

  if (cargando) {
    return <SkeletonPastillero />;
  }

  const modalPermisosAlarmas = (
    <PermisosAlarmasDialog
      abierto={mostrarAsistentePermisosAlarmas}
      estadoPermisoAlarmas={estadoPermisoAlarmas}
      onSolicitarPermiso={handleSolicitarPermisoAlarmas}
      onAbrirAjusteExacto={handleAbrirAjusteExactoAlarmas}
      onCerrar={cerrarAsistentePermisosAlarmas}
    />
  );

  // 1. Dispositivo nuevo sin perfil ni PIN (y que no ha elegido modo invitado en esta sesión):
  // Mostrar pantalla de Registro Inicial / Restaurar Copia de Seguridad
  if (!paciente && !tienePin && !registroOmitido) {
    return (
      <>
        <Suspense fallback={<SkeletonPastillero />}>
          <RegistroInicial
            onRegistroCompletado={() => {
              sessionStorage.removeItem('pastillero_registro_omitido');
              setRegistroOmitido(false);
              cargarDatos();
            }}
            onOmitirRegistro={handleOmitirRegistro}
          />
        </Suspense>
        {modalPermisosAlarmas}
      </>
    );
  }

  // 1b. Si la BD indica PIN activo pero fue borrado del almacenamiento local, bloquear acceso directo (permitiendo SOS o reinicio seguro)
  if (integridadPinRota && !tienePin) {
    const handleReiniciarPorIntegridad = async () => {
      if (!window.confirm('¿Borrar los datos locales del dispositivo y reiniciar la app? Esta acción no se puede deshacer.')) return;
      await borrarTodaLaBaseLocal();
      limpiarAlmacenamientoApp();
      await handleRestablecerApp();
    };

    return (
      <>
        <div className="min-h-[100dvh] w-full overflow-x-clip bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-amber-300 dark:border-amber-800 space-y-5 text-center">
            <h2 className="text-xl font-black text-amber-700 dark:text-amber-300">Protección por PIN interrumpida</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Este perfil tenía PIN activado, pero la clave local ya no se encuentra en el navegador. Por seguridad, puedes consultar la Ficha Médica SOS o reiniciar el dispositivo.
            </p>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => abrirFichaSOS('Integridad PIN rota (Bypass SOS)')}
                className="w-full min-h-12 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl text-sm transition"
              >
                Abrir Ficha Médica SOS
              </button>
              <button
                type="button"
                onClick={handleReiniciarPorIntegridad}
                className="w-full min-h-12 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs transition"
              >
                Borrar datos locales y empezar de nuevo
              </button>
            </div>
          </div>
        </div>
        <SOSModal
          isOpen={sosAbierto}
          onClose={() => setSosAbierto(false)}
          paciente={paciente}
          medicamentosActivos={medicamentosActivos}
          estaOnline={estaOnline}
        />
      </>
    );
  }

  // 2. Si tiene PIN configurado y la sesión está bloqueada: Mostrar Pantalla de PIN / Huella con Bypass SOS
  if (tienePin && !desbloqueado) {
    return (
      <>
        <PinLockScreen
          onDesbloquear={handleDesbloquear}
          onAbrirSOS={() => abrirFichaSOS('Pantalla bloqueada (Bypass SOS)')}
        />
        {/* Bypass SOS para Emergencias Médicas sin desbloquear la app */}
        <SOSModal
          isOpen={sosAbierto}
          onClose={() => setSosAbierto(false)}
          paciente={paciente}
          medicamentosActivos={medicamentosActivos}
          estaOnline={estaOnline}
        />
      </>
    );
  }

  // 3. Aplicación Desbloqueada
  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      {cortinaPrivacidad && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center text-white text-sm font-bold"
        >
          Pastillero protegido
        </div>
      )}

      {/* Header Superior con Switch de Tema, Botón de Bloqueo y Botón Fijo SOS */}
      <Header 
        onOpenSOS={() => abrirFichaSOS('Barra superior')} 
        onBloquearApp={handleBloquearApp}
        paciente={paciente}
        temaActual={tema}
        onAlternarTema={handleAlternarTema}
        esOscuro={esOscuro}
        estaOnline={estaOnline}
      />

      {/* Contenedor Principal */}
      <main className="flex-1 max-w-2xl w-full mx-auto p-3 sm:p-6 pb-20 sm:pb-24">
        <ErrorBoundaryVista resetKey={tabActiva}>
          <Suspense fallback={<SkeletonContenidoVista />}>
            {tabActiva === 'hoy' && (
              <HoyView
                medicamentos={medicamentos}
                historial={historial}
                paciente={paciente}
                modoGrande={modoGrande}
                reducirMovimiento={accesibilidad.reducirMovimiento}
                estadoPermisoAlarmas={estadoPermisoAlarmas}
                onSolicitarPermisoAlarmas={handleSolicitarPermisoAlarmas}
                onAbrirAjusteExactoAlarmas={handleAbrirAjusteExactoAlarmas}
                onIrAMedicamentos={() => cambiarTab('medicamentos')}
                onIrAHistorial={() => {
                  const ayer = new Date();
                  ayer.setDate(ayer.getDate() - 1);
                  cambiarTab('historial', formatearFechaLocalISO(ayer));
                }}
                onIrAPerfil={() => cambiarTab('perfil')}
                onRecargarDatos={recargarTomasYStock}
              />
            )}

            {tabActiva === 'medicamentos' && (
              <MedicamentosView
                medicamentos={medicamentos}
                onRecargarDatos={cargarDatos}
              />
            )}

            {tabActiva === 'historial' && (
              <HistorialView
                historial={historial}
                totalHistorialBD={totalHistorialBD}
                medicamentos={medicamentos}
                paciente={paciente}
                diaInicial={diaHistorialInicial}
                estaOnline={estaOnline}
                onRecargarDatos={recargarTomasYStock}
                onCargarTodoHistorial={handleCargarTodoHistorial}
              />
            )}

            {tabActiva === 'perfil' && (
              <PerfilView
                paciente={paciente}
                medicamentosCount={medicamentos.length}
                onRecargarDatos={cargarDatos}
                onBloquearApp={handleBloquearApp}
                onAbrirSOS={() => abrirFichaSOS('Sección 1 de Perfil')}
                temaActual={tema}
                onCambiarTema={handleCambiarTema}
                accesibilidad={accesibilidad}
                onCambiarAccesibilidad={handleCambiarAccesibilidad}
                onRestablecerApp={handleRestablecerApp}
              />
            )}
          </Suspense>
        </ErrorBoundaryVista>
      </main>

      {/* Modal Ficha Médica de Emergencia SOS */}
      <SOSModal
        isOpen={sosAbierto}
        onClose={() => setSosAbierto(false)}
        paciente={paciente}
        medicamentosActivos={medicamentosActivos}
        estaOnline={estaOnline}
      />

      {modalPermisosAlarmas}

      {/* Navegación Inferior */}
      <Navigation
        tabActiva={tabActiva}
        setTabActiva={cambiarTab}
        hayStockBajo={hayStockBajo}
      />
    </div>
  );
}
