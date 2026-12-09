import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  solicitarAlmacenamientoPersistente,
  leerPacienteYMedicamentos,
  leerHistorialVentana,
  leerMedicamentosYHistorial
} from '../db/repositorio';
import { SYNC_CHANNEL_NAME, notificarSyncEntrePestanas } from '../db/operaciones';
import { calcularTomasDelDia, calcularDiasStockRestante } from './timeUtils';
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

  useEffect(() => {
    solicitarAlmacenamientoPersistente().catch(console.warn);
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const canal = new BroadcastChannel(SYNC_CHANNEL_NAME);
    canal.onmessage = (ev) => {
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

  useEffect(() => {
    if (typeof navigator === 'undefined' || typeof navigator.setAppBadge !== 'function') return;
    if (tienePin && !desbloqueado) {
      navigator.clearAppBadge?.().catch(() => {});
      return;
    }
    const hoy = new Date();
    const tomadasHoy = new Set(
      historial.filter(h => h?.estado === 'tomado').map(h => `${h.medicamentoId}_${h.horaProgramada}`)
    );
    let pendientes = 0;
    for (const med of medicamentosActivos) {
      for (const toma of calcularTomasDelDia(med, hoy)) {
        if (!tomadasHoy.has(`${med.id}_${toma.horaProgramadaId}`)) pendientes++;
      }
    }
    if (pendientes > 0) navigator.setAppBadge(pendientes).catch(() => {});
    else navigator.clearAppBadge?.().catch(() => {});
  }, [medicamentosActivos, historial, tienePin, desbloqueado]);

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
    cargarDatos,
    recargarTomasYStock,
    handleCargarTodoHistorial,
    handleDesbloquear,
    handleBloquearApp,
    handleOmitirRegistro,
    handleRestablecerApp
  };
}
