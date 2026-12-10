/**
 * Gestor de Tema Visual (Claro / Oscuro / Automático) para Pastillero.
 * Controla la clase 'dark' en el elemento raíz <html> y persiste en localStorage.
 */

const THEME_STORAGE_KEY = 'pastillero_tema_preferido';

/**
 * Obtiene el tema guardado o 'auto' por defecto.
 * @returns {'light' | 'dark' | 'auto'}
 */
export function obtenerTemaGuardado() {
  if (typeof window === 'undefined') return 'auto';
  const guardado = localStorage.getItem(THEME_STORAGE_KEY);
  if (guardado === 'light' || guardado === 'dark' || guardado === 'auto') {
    return guardado;
  }
  return 'auto';
}

/**
 * Aplica el tema seleccionado al DOM.
 * @param {'light' | 'dark' | 'auto'} tema 
 * @returns {boolean} Retorna true si el tema final resultante es oscuro.
 */
export function aplicarTema(tema) {
  if (typeof window === 'undefined') return false;

  const root = document.documentElement;
  let esOscuro = false;

  if (tema === 'dark') {
    esOscuro = true;
  } else if (tema === 'light') {
    esOscuro = false;
  } else {
    // Modo automático: según la preferencia del sistema
    esOscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  if (esOscuro) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  localStorage.setItem(THEME_STORAGE_KEY, tema);

  // Actualizar también la meta etiqueta theme-color del navegador
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', esOscuro ? '#020617' : '#0284c7');
  }

  return esOscuro;
}

/**
 * Alterna rápidamente entre Claro y Oscuro.
 * @param {'light' | 'dark' | 'auto'} temaActual 
 * @returns {'light' | 'dark'}
 */
export function alternarTemaRapido(temaActual) {
  const root = document.documentElement;
  const esOscuroAhora = root.classList.contains('dark');
  const nuevoTema = esOscuroAhora ? 'light' : 'dark';
  aplicarTema(nuevoTema);
  return nuevoTema;
}
