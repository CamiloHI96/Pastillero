/**
 * Pila centralizada para el botón físico Atrás en Android (cierra modales <dialog> o regresa de vista).
 */
const manejadores = [];

export function ejecutarBackNavegacion() {
  if (typeof document !== 'undefined') {
    const dialogos = document.querySelectorAll('dialog[open]');
    if (dialogos.length > 0) {
      const ultimo = dialogos[dialogos.length - 1];
      if (typeof globalThis.Event === 'function') {
        ultimo.dispatchEvent(new globalThis.Event('cancel', { cancelable: true }));
      }
      return true;
    }
  }
  for (let i = manejadores.length - 1; i >= 0; i--) {
    try {
      if (manejadores[i]() === true) return true;
    } catch {
      // Continúa con el siguiente manejador si alguno falla
    }
  }
  return false;
}

export function registrarBackHandler(fn) {
  if (typeof fn !== 'function') return () => {};
  manejadores.push(fn);
  return () => {
    const idx = manejadores.lastIndexOf(fn);
    if (idx !== -1) manejadores.splice(idx, 1);
  };
}

if (typeof window !== 'undefined') {
  window.__pastilleroBackHandler = ejecutarBackNavegacion;
}
