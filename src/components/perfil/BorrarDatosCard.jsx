import React, { useState } from 'react';
import { Trash2, RotateCcw } from 'lucide-react';
import { borrarTodaLaBaseLocal } from '../../db/repositorio';
import { limpiarAlmacenamientoApp } from '../../utils/accessibility';
import { ConfirmDialog, AlertBanner, SeccionDesplegable } from '../FeedbackUI';

/**
 * Tarjeta para borrar por completo los datos locales y volver a la pantalla de registro inicial.
 */
export default function BorrarDatosCard({ onRestablecerApp }) {
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState('');

  const ejecutarBorradoTotal = async () => {
    setConfirmando(false);
    setBorrando(true);
    setErrorBorrado('');
    try {
      await borrarTodaLaBaseLocal();
      limpiarAlmacenamientoApp();
      if (onRestablecerApp) {
        await onRestablecerApp();
      }
    } catch (error) {
      console.error('[Pastillero] Error al restablecer datos:', error);
      setErrorBorrado('No se pudieron borrar todos los datos locales. Inténtalo nuevamente.');
      setBorrando(false);
    }
  };

  return (
    <SeccionDesplegable
      titulo="6. Borrar Datos"
      subtitulo="Reinicia Pastillero desde cero"
      icono={Trash2}
      iconBgClass="bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
      variante="danger"
    >
      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Elimina tu ficha médica, medicamentos, historial de tomas, PIN de seguridad y registros de este dispositivo. Si deseas conservar tu información, exporta primero una <strong>Copia de Seguridad</strong> arriba.
      </p>

      <AlertBanner tipo="error" mensaje={errorBorrado} />

      <button
        type="button"
        disabled={borrando}
        onClick={() => setConfirmando(true)}
        className="w-full min-h-12 h-auto py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm leading-tight shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 transition active:scale-[0.98]"
      >
        <RotateCcw className="w-4 h-4 shrink-0" />
        <span>{borrando ? 'Borrando datos...' : 'Borrar Todo y Volver al Registro'}</span>
      </button>

      <ConfirmDialog
        abierto={confirmando}
        titulo="¿Borrar todos los datos?"
        mensaje="Esta acción eliminará permanentemente tu ficha médica, medicamentos, historial, PIN y logs de este navegador. La app quedará vacía lista para registrarse otra vez."
        textoConfirmar="Sí, borrar todo"
        textoCancelar="Cancelar"
        peligroso
        onConfirmar={ejecutarBorradoTotal}
        onCancelar={() => setConfirmando(false)}
      />
    </SeccionDesplegable>
  );
}
