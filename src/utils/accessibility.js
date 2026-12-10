/**
 * Utilidades globales de accesibilidad visual y restablecimiento local de fábrica.
 */
import { LOG_STORAGE_KEY, LOG_DISCRETO_KEY } from './logger.js';

const A11Y_KEYS = {
  modoGrande: 'pastillero_modo_grande',
  altoContraste: 'pastillero_alto_contraste',
  reducirMovimiento: 'pastillero_reducir_movimiento'
};

export const PREFERENCIAS_A11Y_DEFECTO = {
  modoGrande: false,
  altoContraste: false,
  reducirMovimiento: false
};

export const APP_RESET_LOCAL_KEYS = [
  'pastillero_pin',
  'pastillero_pin_hash',
  'pastillero_pin_lock_until',
  'pastillero_pin_fallos',
  'pastillero_biometria_activada',
  'pastillero_biometria_id',
  'pastillero_ultimo_backup',
  LOG_STORAGE_KEY,
  LOG_DISCRETO_KEY,
  'pastillero_hoy_compacto',
  'pastillero_web_preview_db',
  'pastillero_alarmas_activas',
  'pastillero_alarmas_discretas',
  'pastillero_permisos_inicio_v1',
  'pastillero_github_repo',
  A11Y_KEYS.modoGrande,
  A11Y_KEYS.altoContraste,
  A11Y_KEYS.reducirMovimiento
];

export const APP_RESET_SESSION_KEYS = [
  'pastillero_sesion_activa',
  'pastillero_registro_omitido'
];

/**
 * Lee las preferencias de accesibilidad guardadas en localStorage.
 */
export function leerPreferenciasAccesibilidad(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ...PREFERENCIAS_A11Y_DEFECTO };
  return {
    modoGrande: storage.getItem(A11Y_KEYS.modoGrande) === 'true',
    altoContraste: storage.getItem(A11Y_KEYS.altoContraste) === 'true',
    reducirMovimiento: storage.getItem(A11Y_KEYS.reducirMovimiento) === 'true'
  };
}

/**
 * Aplica clases globales de accesibilidad al elemento <html> y persiste en localStorage.
 */
export function aplicarAccesibilidadDOM(prefs) {
  const estado = { ...PREFERENCIAS_A11Y_DEFECTO, ...(prefs || {}) };

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('a11y-large-text', Boolean(estado.modoGrande));
    root.classList.toggle('a11y-high-contrast', Boolean(estado.altoContraste));
    root.classList.toggle('a11y-reduced-motion', Boolean(estado.reducirMovimiento));
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(A11Y_KEYS.modoGrande, estado.modoGrande ? 'true' : 'false');
    localStorage.setItem(A11Y_KEYS.altoContraste, estado.altoContraste ? 'true' : 'false');
    localStorage.setItem(A11Y_KEYS.reducirMovimiento, estado.reducirMovimiento ? 'true' : 'false');
  }

  return estado;
}

/**
 * Elimina las claves personales, de seguridad, accesibilidad, logs y sesión para reiniciar la app.
 */
export function limpiarAlmacenamientoApp({
  localStorageRef = typeof localStorage !== 'undefined' ? localStorage : null,
  sessionStorageRef = typeof sessionStorage !== 'undefined' ? sessionStorage : null
} = {}) {
  if (localStorageRef) {
    APP_RESET_LOCAL_KEYS.forEach(k => localStorageRef.removeItem(k));
  }
  if (sessionStorageRef) {
    APP_RESET_SESSION_KEYS.forEach(k => sessionStorageRef.removeItem(k));
  }
}
