import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  solicitarAlmacenamientoPersistente,
  leerPacienteYMedicamentos,
  leerHistorialVentana,
  leerMedicamentosYHistorial,
  resincronizarAlarmasBD
} from '../db/repositorio';
import { SYNC_CHANNEL_NAME, TAB_INSTANCE_ID } from '../db/repositorio';
import { notificarSyncEntrePestanas } from '../db/operaciones';
import {
  consultarEstadoPermisoAlarmas,
  abrirAjusteAlarmasExactas,
  solicitarPermisosAlarmasInicio,
  necesitaPermisosAlarmasNativas
} from '../platform/alarmas';
import { esPlataformaNativa } from '../platform/entorno';
import { calcularDiasStockRestante } from './timeUtils';
import { PREFERENCIAS_A11Y_DEFECTO, aplicarAccesibilidadDOM } from './accessibility';
import { tienePinConfigurado } from './seguridadCrypto';
import { registrarLog } from './logger';

const HISTORIAL_VENTANA_INICIAL = 250;
const TIEMPO_INACTIVIDAD_MS = 5 * 60 * 1000;
const TIEMPO_SEGUNDO_PLANO_MS = 2 * 60 * 1000;

/**
 * Hook de sesión, datos IndexedDB acotados, sincronización multi-pestaña, auto-bloqueo,
 * cortina de privacidad, integridad de PIN y App Badging API.
 */
export function usePastilleroSession({ setTabActiva, setSosAbierto, setAccesibilidad }) {
  const [paciente, setPaciente] = useState(null);
  const [medicamentos, setMedicamentos] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [totalHistorialBD, setTotalHistorialBD] = useState(0);
  const cargarHistorialCompletoRef = useRef(false);
  const [cortinaPrivacidad, setCortinaPrivacidad] = useState(false);
  const [integridadPinRota, setIntegridadPinRota] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [tienePin, setTienePin] = useState(false);
  const [desbloqueado, setDesbloqueado] = useState(false);
  const [estadoPermisoAlarmas, setEstadoPermisoAlarmas] = useState({ permiso: 'web', exacto: 'web' });
  const [permisoInicioListo, setPermisoInicioListo] = useState(false);
  const [asistentePermisosCerrado, setAsistentePermisosCerrado] = useState(false);
  const permisoInicioVerificadoRef = useRef(false);
  const estadoPermisoPrevRef = useRef({ permiso: 'web', exacto: 'web' });
  const medicamentosActivosCountRef = useRef(0);
  const [registroOmitido, setRegistroOmitido] = useState(
    () => sessionStorage.getItem('pastillero_registro_omitido') === 'true'
  );

  const leerHistorialReciente = useCallback(
    (completo = cargarHistorialCompletoRef.current) =>
      leerHistorialVentana({ completo, limite: HISTORIAL_VENTANA_INICIAL }),
    []
  );

  const cargarDatos = useCallback(async () => {
    try {
      const pinConfigurado = tienePinConfigurado();
      const sesionActiva = sessionStorage.getItem('pastillero_sesion_activa') === 'true';

      const { paciente: perfilPaciente, medicamentos: todosMedicamentos } =
        await leerPacienteYMedicamentos();

      const bloqueoAlterado = Boolean(perfilPaciente?.proteccionPin && !pinConfigurado);
      const puedeLeerHistorial = !bloqueoAlterado && (!pinConfigurado || sesionActiva);
      const histRes = puedeLeerHistorial
        ? await leerHistorialReciente()
        : { lista: [], total: 0 };

      setPaciente(perfilPaciente || null);
      setMedicamentos(todosMedicamentos || []);
      setHistorial(histRes.lista);
      setTotalHistorialBD(histRes.total);
      setIntegridadPinRota(bloqueoAlterado);
      setTienePin(pinConfigurado);
      setDesbloqueado(sesionActiva && !bloqueoAlterado);
    } catch (error) {
      console.error('[Pastillero] Error cargando base de datos:', error);
    } finally {
      setCargando(false);
    }
  }, [leerHistorialReciente]);

  const recargarTomasYStock = useCallback(async () => {
    try {
      const { medicamentos: todosMedicamentos, historial: listaHist, totalHistorial } =
        await leerMedicamentosYHistorial({
          completo: cargarHistorialCompletoRef.current,
          limite: HISTORIAL_VENTANA_INICIAL
        });
      setMedicamentos(todosMedicamentos);
      setHistorial(listaHist);
      setTotalHistorialBD(totalHistorial);
    } catch (error) {
      console.error('[Pastillero] Error recargando tomas y stock:', error);
    }
  }, []);

  const handleCargarTodoHistorial = useCallback(async () => {
    cargarHistorialCompletoRef.current = true;
    const histRes = await leerHistorialReciente(true);
    setHistorial(histRes.lista);
    setTotalHistorialBD(histRes.total);
  }, [leerHistorialReciente]);

  const sincronizarAlarmasSesion = useCallback(async (solicitarPermiso = false) => {
    const res = await resincronizarAlarmasBD({ solicitarPermiso });
    if (res?.permiso && res.permiso !== 'error') {
      const siguiente = { permiso: res.permiso, exacto: res.exacto };
      estadoPermisoPrevRef.current = siguiente;
      setEstadoPermisoAlarmas(siguiente);
    } else {
      const estado = await consultarEstadoPermisoAlarmas().catch(() => ({ permiso: 'web', exacto: 'web' }));
      estadoPermisoPrevRef.current = estado;
      setEstadoPermisoAlarmas(estado);
    }
    return res;
  }, []);

  const refrescarEstadoPermisosAlarmas = useCallback(async () => {
    if (!esPlataformaNativa()) return { permiso: 'web', exacto: 'web' };
    const prev = estadoPermisoPrevRef.current;
    const estado = await consultarEstadoPermisoAlarmas().catch(() => ({ permiso: 'web', exacto: 'web' }));
    estadoPermisoPrevRef.current = estado;
    setEstadoPermisoAlarmas(estado);
    const mejoroPermiso = prev.permiso !== 'granted' && estado.permiso === 'granted';
    const mejoroExacto = prev.exacto === 'denied' && estado.exacto === 'granted';
    if ((mejoroPermiso || mejoroExacto) && medicamentosActivosCountRef.current > 0) {
      resincronizarAlarmasBD({ solicitarPermiso: false }).catch(() => {});
    }
    return estado;
  }, []);

  const handleSolicitarPermisoAlarmas = useCallback(async () => {
    if (!esPlataformaNativa()) return { permiso: 'web', exacto: 'web' };
    if (medicamentosActivosCountRef.current > 0) {
      return sincronizarAlarmasSesion(true);
    }
    const res = await solicitarPermisosAlarmasInicio().catch(() => ({ permiso: 'denied', exacto: 'denied' }));
    const siguiente = { permiso: res.permiso, exacto: res.exacto };
    estadoPermisoPrevRef.current = siguiente;
    setEstadoPermisoAlarmas(siguiente);
    return siguiente;
  }, [sincronizarAlarmasSesion]);

  const handleAbrirAjusteExactoAlarmas = useCallback(async () => {
    await abrirAjusteAlarmasExactas().catch(() => {});
    await refrescarEstadoPermisosAlarmas();
  }, [refrescarEstadoPermisosAlarmas]);

  useEffect(() => {
    solicitarAlmacenamientoPersistente().catch(console.warn);
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    medicamentosActivosCountRef.current = medicamentos.filter(m => m.activo).length;
  }, [medicamentos]);

  useEffect(() => {
    if (cargando || (tienePin && !desbloqueado)) return;
    if (!esPlataformaNativa()) {
      setPermisoInicioListo(true);
      return;
    }
    if (permisoInicioVerificadoRef.current) return;
    permisoInicioVerificadoRef.current = true;

    let cancelado = false;
    (async () => {
      try {
        const yaSolicitado = localStorage.getItem('pastillero_permisos_inicio_v1') === 'true';
        const actual = await consultarEstadoPermisoAlarmas();
        const debePedir = !yaSolicitado || actual.permiso === 'prompt' || actual.permiso === 'prompt-with-rationale';
        const resultado = debePedir ? await solicitarPermisosAlarmasInicio() : actual;
        localStorage.setItem('pastillero_permisos_inicio_v1', 'true');
        if (cancelado) return;
        const siguiente = { permiso: resultado.permiso, exacto: resultado.exacto };
        estadoPermisoPrevRef.current = siguiente;
        setEstadoPermisoAlarmas(siguiente);
        if (resultado.solicitado || resultado.permiso !== 'granted' || resultado.exacto === 'denied') {
          registrarLog(
            'SISTEMA',
            'PERMISOS_ALARMAS_INICIO',
            `Notificaciones: ${resultado.permiso} · Alarmas exactas: ${resultado.exacto}`
          );
        }
      } catch {
        // En entornos sin permisos nativos mantiene estado seguro
      } finally {
        if (!cancelado) setPermisoInicioListo(true);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [cargando, tienePin, desbloqueado]);

  useEffect(() => {
    if (!esPlataformaNativa() || cargando || (tienePin && !desbloqueado)) return undefined;
    const onRegreso = () => {
      if (document.visibilityState !== 'hidden') {
        refrescarEstadoPermisosAlarmas();
      }
    };
    window.addEventListener('focus', onRegreso);
    document.addEventListener('visibilitychange', onRegreso);
    return () => {
      window.removeEventListener('focus', onRegreso);
      document.removeEventListener('visibilitychange', onRegreso);
    };
  }, [cargando, tienePin, desbloqueado, refrescarEstadoPermisosAlarmas]);

  useEffect(() => {
    if (cargando) return;
    if (tienePin && !desbloqueado) return;
    if (medicamentos.some(m => m.activo)) {
      sincronizarAlarmasSesion(true);
    }
  }, [cargando, tienePin, desbloqueado, medicamentos.length, sincronizarAlarmasSesion]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const canal = new BroadcastChannel(SYNC_CHANNEL_NAME);
    canal.onmessage = (ev) => {
      if (ev?.data?.senderId === TAB_INSTANCE_ID) return;
      if (ev?.data?.motivo === 'BLOQUEO') {
        sessionStorage.removeItem('pastillero_sesion_activa');
        setDesbloqueado(false);
        setCortinaPrivacidad(false);
        setHistorial([]);
        return;
      }
      cargarDatos();
    };
    return () => canal.close();
  }, [cargarDatos]);

  const handleDesbloquear = async (metodo = 'PIN') => {
    sessionStorage.setItem('pastillero_sesion_activa', 'true');
    setDesbloqueado(true);
    setCortinaPrivacidad(false);
    registrarLog('SEGURIDAD', 'DESBLOQUEO_EXITO', `Acceso autorizado mediante ${metodo}`);
    try {
      const histRes = await leerHistorialReciente();
      setHistorial(histRes.lista);
      setTotalHistorialBD(histRes.total);
    } catch (err) {
      console.warn('[Pastillero] Error cargando historial post-desbloqueo:', err);
    }
  };

  const handleBloquearApp = () => {
    if (tienePinConfigurado()) {
      sessionStorage.removeItem('pastillero_sesion_activa');
      setDesbloqueado(false);
      setCortinaPrivacidad(false);
      setHistorial([]);
      setTienePin(true);
      notificarSyncEntrePestanas('BLOQUEO');
      registrarLog('SEGURIDAD', 'BLOQUEO_MANUAL', 'Aplicación bloqueada manualmente con candado');
      return;
    }
    if (!paciente) {
      sessionStorage.removeItem('pastillero_registro_omitido');
      setRegistroOmitido(false);
      registrarLog('SEGURIDAD', 'SALIDA_MODO_INVITADO', 'Regreso a pantalla de registro inicial');
      return;
    }
    setTabActiva('perfil');
  };

  const handleOmitirRegistro = () => {
    sessionStorage.setItem('pastillero_registro_omitido', 'true');
    setRegistroOmitido(true);
    registrarLog('SEGURIDAD', 'MODO_INVITADO_INICIADO', 'Exploración iniciada sin registro');
  };

  const ocultoDesdeRef = useRef(null);
  useEffect(() => {
    if (!tienePin || !desbloqueado) return undefined;
    let timerInactividad;

    const bloquearPorInactividad = () => {
      sessionStorage.removeItem('pastillero_sesion_activa');
      setDesbloqueado(false);
      setCortinaPrivacidad(false);
      setHistorial([]);
      notificarSyncEntrePestanas('BLOQUEO');
      registrarLog('SEGURIDAD', 'AUTO_BLOQUEO_INACTIVIDAD', 'Sesión bloqueada automáticamente tras pausa de uso');
    };

    const reiniciarTimer = () => {
      clearTimeout(timerInactividad);
      timerInactividad = setTimeout(bloquearPorInactividad, TIEMPO_INACTIVIDAD_MS);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        ocultoDesdeRef.current = Date.now();
        setCortinaPrivacidad(true);
      } else {
        setCortinaPrivacidad(false);
        if (ocultoDesdeRef.current !== null) {
          const transcurrido = Date.now() - ocultoDesdeRef.current;
          ocultoDesdeRef.current = null;
          if (transcurrido >= TIEMPO_SEGUNDO_PLANO_MS) bloquearPorInactividad();
          else reiniciarTimer();
        }
      }
    };

    reiniciarTimer();
    const eventos = ['pointerdown', 'keydown', 'touchstart'];
    eventos.forEach(ev => window.addEventListener(ev, reiniciarTimer, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimeout(timerInactividad);
      eventos.forEach(ev => window.removeEventListener(ev, reiniciarTimer));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [tienePin, desbloqueado]);

  const handleRestablecerApp = async () => {
    cargarHistorialCompletoRef.current = false;
    setPaciente(null);
    setMedicamentos([]);
    setHistorial([]);
    setTotalHistorialBD(0);
    setIntegridadPinRota(false);
    setTienePin(false);
    setDesbloqueado(false);
    setCortinaPrivacidad(false);
    setRegistroOmitido(false);
    setTabActiva('hoy');
    setSosAbierto(false);
    const defecto = { ...PREFERENCIAS_A11Y_DEFECTO };
    setAccesibilidad(defecto);
    aplicarAccesibilidadDOM(defecto);
    await cargarDatos();
  };

  const medicamentosActivos = useMemo(() => medicamentos.filter(m => m.activo), [medicamentos]);
  const hayStockBajo = useMemo(
    () => medicamentosActivos.some(m => {
      const dias = calcularDiasStockRestante(m);
      return (Number(m.stock) || 0) < 5 || (dias !== null && dias <= 5);
    }),
    [medicamentosActivos]
  );
  const { necesitaAlgo: faltanPermisosAlarmas } = necesitaPermisosAlarmasNativas(
    estadoPermisoAlarmas,
    esPlataformaNativa()
  );
  const mostrarAsistentePermisosAlarmas = Boolean(
    !cargando &&
      !(tienePin && !desbloqueado) &&
      permisoInicioListo &&
      !asistentePermisosCerrado &&
      faltanPermisosAlarmas
  );

  return {
    paciente,
    medicamentos,
    medicamentosActivos,
    historial,
    totalHistorialBD,
    cortinaPrivacidad,
    integridadPinRota,
    cargando,
    tienePin,
    desbloqueado,
    registroOmitido,
    setRegistroOmitido,
    hayStockBajo,
    estadoPermisoAlarmas,
    mostrarAsistentePermisosAlarmas,
    cerrarAsistentePermisosAlarmas: () => setAsistentePermisosCerrado(true),
    handleSolicitarPermisoAlarmas,
    handleAbrirAjusteExactoAlarmas,
    cargarDatos,
    recargarTomasYStock,
    handleCargarTodoHistorial,
    handleDesbloquear,
    handleBloquearApp,
    handleOmitirRegistro,
    handleRestablecerApp
  };
}
