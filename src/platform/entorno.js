/**
 * Detección unificada de plataforma nativa (Capacitor Android/iOS) vs navegador Web.
 */
import { Capacitor } from '@capacitor/core';

export const APP_VERSION_ACTUAL = '0.0.1';

export function esPlataformaNativa() {
  try {
    return Boolean(Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function obtenerPlataformaActual() {
  try {
    return Capacitor?.getPlatform?.() || 'web';
  } catch {
    return 'web';
  }
}

export function esAndroidNativo() {
  return esPlataformaNativa() && obtenerPlataformaActual() === 'android';
}

export function esIosNativo() {
  return esPlataformaNativa() && obtenerPlataformaActual() === 'ios';
}
