import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Search, X, ChevronDown, Lock } from 'lucide-react';
import { registrarLog } from '../utils/logger';

/**
 * Límite de error para evitar pantalla en negro si falla una vista lazy o un módulo tras actualización PWA.
 */
export class ErrorBoundaryVista extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    registrarLog('SISTEMA', 'ERROR_VISTA', error?.message || 'Error inesperado al renderizar vista');
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-rose-300 dark:border-rose-800 text-center space-y-3 shadow-sm">
          <p className="text-sm font-black text-rose-700 dark:text-rose-300">
            No se pudo mostrar esta vista.
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Si acabas de actualizar Pastillero, recarga la página para cargar la última versión.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 px-5 py-2 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black"
          >
            Recargar Pastillero
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Hook compartido para sincronizar apertura/cierre de un elemento nativo HTML5 <dialog>.
 */
function useModalDialog(abierto) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (abierto && !dialog.open) dialog.showModal();
    else if (!abierto && dialog.open) dialog.close();
  }, [abierto]);
  return ref;
}

/**
 * Contenedor nativo HTML5 (<dialog>) unificado con Escape, cierre por backdrop y animación uniforme.
 */
export function ModalDialog({
  abierto,
  onClose,
  ariaLabel,
  className = '',
  closeOnBackdrop = true,
  children
}) {
  const dialogRef = useModalDialog(abierto);
  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === dialogRef.current) onClose?.();
      }}
      className={className}
    >
      {children}
    </dialog>
  );
}

/**
 * Contenedor colapsable animado con CSS Grid (0fr -> 1fr) sin saltos de layout.
 */
export function PanelColapsable({ abierto, className = '', children }) {
  return (
    <div className="collapse-panel" data-open={abierto ? 'true' : 'false'} aria-hidden={!abierto}>
      <div className="collapse-inner">
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}

/**
 * Diálogo nativo HTML5 (<dialog>) para confirmaciones táctiles sin confirm() del navegador.
 */
export function ConfirmDialog({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  peligroso = false,
  onConfirmar,
  onCancelar
}) {
  return (
    <ModalDialog
      abierto={abierto}
      onClose={onCancelar}
      ariaLabel={titulo}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl p-0 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 shadow-2xl backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 space-y-4">
        <div className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
          peligroso
            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
            : 'bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
        }`}>
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div className="text-center space-y-1.5">
          <h3 className="text-lg font-black leading-tight">{titulo}</h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{mensaje}</p>
        </div>

        <div className="flex flex-col-reverse min-[360px]:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancelar}
            className="flex-1 min-h-12 h-auto py-2.5 px-3 rounded-2xl border border-slate-300 dark:border-slate-700 font-bold text-xs sm:text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 leading-tight"
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            className={`flex-1 min-h-12 h-auto py-2.5 px-3 rounded-2xl font-black text-xs sm:text-sm text-white shadow transition active:scale-95 leading-tight ${
              peligroso ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-600 hover:bg-sky-700'
            }`}
          >
            {textoConfirmar}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

/**
 * Barra de búsqueda táctil compartida con botón de limpieza rápida.
 */
export function SearchBarInput({
  value,
  onChange,
  placeholder = 'Buscar...',
  ariaLabel = 'Buscar',
  focusRingClass = 'focus:ring-sky-500'
}) {
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full h-11 pl-10 pr-9 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 ${focusRingClass}`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpiar búsqueda"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/**
 * Banner inline para avisos de éxito, error o información sin alert() del navegador.
 */
export function AlertBanner({ tipo = 'info', mensaje }) {
  if (!mensaje) return null;

  const estilos = tipo === 'error'
    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
    : tipo === 'ok'
    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
    : 'bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-800 text-sky-800 dark:text-sky-200';

  const Icon = tipo === 'error' ? AlertTriangle : tipo === 'ok' ? CheckCircle2 : Info;

  return (
    <div role="status" className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${estilos}`}>
      <Icon className="w-4 h-4 shrink-0" />
      <span>{mensaje}</span>
    </div>
  );
}

/**
 * Tarjeta desplegable accesible para agrupar secciones de Perfil con despliegue suave.
 */
export function SeccionDesplegable({
  titulo,
  subtitulo,
  icono: Icono,
  iconBgClass = 'bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400',
  variante = 'default',
  abiertaInicial = false,
  children
}) {
  const [abierta, setAbierta] = useState(abiertaInicial);
  const esSos = variante === 'sos';
  const cardClass = esSos
    ? 'bg-gradient-to-br from-red-600 to-rose-700 text-white border-red-500 shadow-lg shadow-red-600/20'
    : variante === 'danger'
    ? 'bg-white dark:bg-slate-800 border-rose-300 dark:border-rose-900/60 shadow-sm'
    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 shadow-sm';

  return (
    <section
      data-open={abierta ? 'true' : 'false'}
      className={`accordion-details card-interactive rounded-3xl border overflow-hidden ${cardClass}`}
    >
      <button
        type="button"
        aria-expanded={abierta}
        onClick={() => setAbierta(prev => !prev)}
        className="w-full text-left p-4 sm:p-5 min-h-[4.75rem] flex items-center justify-between gap-3 cursor-pointer select-none"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {Icono && (
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconBgClass}`}>
              <Icono className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0 space-y-0.5">
            <h3 className={`text-sm sm:text-base font-black uppercase tracking-wide leading-snug ${
              esSos ? 'text-white' : 'text-slate-800 dark:text-slate-100'
            }`}>
              {titulo}
            </h3>
            {subtitulo && (
              <span className={`text-xs sm:text-sm block leading-snug ${
                esSos ? 'text-red-100/90' : 'text-slate-500 dark:text-slate-400'
              }`}>
                {subtitulo}
              </span>
            )}
          </div>
        </div>

        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 accordion-chevron ${
          esSos
            ? 'bg-white/20 text-white'
            : 'bg-slate-100 dark:bg-slate-700/80 text-slate-600 dark:text-slate-200'
        }`}>
          <ChevronDown className="w-5 h-5" />
        </span>
      </button>

      <PanelColapsable
        abierto={abierta}
        className={`px-4 sm:px-6 pb-5 sm:pb-6 pt-4 border-t space-y-4 ${
          esSos ? 'border-white/20' : 'border-slate-200 dark:border-slate-700'
        }`}
      >
        {children}
      </PanelColapsable>
    </section>
  );
}

/**
 * Diálogo nativo (<dialog>) para pedir contraseña cuando se restaura una copia cifrada AES-256.
 */
export function PromptClaveBackupDialog({ abierto, error = '', onDescifrar, onCancelar }) {
  const [clave, setClave] = useState('');
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    if (abierto) setClave('');
  }, [abierto]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clave || procesando) return;
    setProcesando(true);
    try {
      await onDescifrar(clave);
    } finally {
      setProcesando(false);
    }
  };

  return (
    <ModalDialog
      abierto={abierto}
      onClose={onCancelar}
      ariaLabel="Copia Protegida"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl p-0 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 shadow-2xl backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300">
          <Lock className="w-6 h-6" />
        </div>
        <div className="text-center space-y-1">
          <h3 className="text-lg font-black">Copia Protegida</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ingresa la contraseña con la que cifraste este respaldo `.json`.
          </p>
        </div>
        <AlertBanner tipo="error" mensaje={error} />
        <input
          type="password"
          autoFocus
          required
          placeholder="Contraseña de la copia..."
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className="w-full h-12 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500"
        />
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onCancelar}
            className="flex-1 min-h-11 rounded-2xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={procesando}
            className="flex-1 min-h-11 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black disabled:opacity-50"
          >
            {procesando ? 'Descifrando...' : 'Abrir Copia'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
