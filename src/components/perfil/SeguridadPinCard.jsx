import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { registrarLog } from '../../utils/logger';
import {
  verificarPinSeguro,
  guardarPinSeguro,
  eliminarPinSeguro,
  tienePinConfigurado,
  validarFormatoPin
} from '../../utils/seguridadCrypto';
import { sincronizarMarcaPinEnBD } from '../../db/operaciones';
import { useAvisoTemporal } from '../../utils/uiHooks';
import { AlertBanner, SeccionDesplegable } from '../FeedbackUI';

/**
 * Tarjeta de configuración de PIN con hash SHA-256 + Salt (sin guardar ni mostrar el PIN guardado).
 */
export default function SeguridadPinCard({ onBloquearApp }) {
  const [pinConfigurado, setPinConfigurado] = useState(false);
  const [pinActivo, setPinActivo] = useState(false);
  const [pinActual, setPinActual] = useState('');
  const [nuevoPin, setNuevoPin] = useState('');
  const [mostrarPin, setMostrarPin] = useState(false);
  const [avisoPin, mostrarTemporal] = useAvisoTemporal(4000);

  useEffect(() => {
    const existe = tienePinConfigurado();
    setPinConfigurado(existe);
    setPinActivo(existe);
  }, []);

  const handleGuardarPin = async (e) => {
    e.preventDefault();
    try {
      if (pinConfigurado) {
        const okActual = await verificarPinSeguro(pinActual);
        if (!okActual) {
          mostrarTemporal('error', 'El PIN actual ingresado no coincide.');
          return;
        }
      }

      if (pinActivo) {
        validarFormatoPin(nuevoPin, 'El nuevo PIN debe tener exactamente 4 dígitos numéricos.');
        await guardarPinSeguro(nuevoPin);
        await sincronizarMarcaPinEnBD(true);
        registrarLog(
          'SEGURIDAD',
          pinConfigurado ? 'PIN_MODIFICADO' : 'PIN_ACTIVADO',
          pinConfigurado ? 'PIN actualizado con PBKDF2-SHA-256 + salt' : 'PIN de 4 dígitos activado'
        );
        setPinConfigurado(true);
        setPinActual('');
        setNuevoPin('');
        mostrarTemporal('ok', pinConfigurado ? 'PIN actualizado de forma segura.' : 'PIN activado y cifrado correctamente.');
      } else {
        eliminarPinSeguro();
        await sincronizarMarcaPinEnBD(false);
        setPinConfigurado(false);
        setPinActual('');
        setNuevoPin('');
        registrarLog('SEGURIDAD', 'PIN_DESACTIVADO', 'Bloqueo por PIN desactivado');
        mostrarTemporal('info', 'PIN de seguridad desactivado.');
      }
    } catch (err) {
      mostrarTemporal('error', err.message || 'No se pudo actualizar la configuración del PIN.');
    }
  };

  return (
    <SeccionDesplegable
      titulo="3. Seguridad (PIN)"
      subtitulo="Bloqueo cifrado con hash SHA-256"
      icono={Lock}
      iconBgClass="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400"
    >
      <div className="flex items-start gap-2 p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 text-xs text-indigo-900 dark:text-indigo-200">
        <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <span>
          {pinConfigurado
            ? 'Tu PIN está guardado como resumen criptográfico (SHA-256 + Salt), nunca en texto visible.'
            : 'Protege tus medicamentos e historial. La ficha de emergencia SOS siempre queda accesible sin PIN.'}
        </span>
      </div>

      <AlertBanner tipo={avisoPin?.tipo} mensaje={avisoPin?.mensaje} />

      <form onSubmit={handleGuardarPin} className="space-y-3.5">
        <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700">
          <div>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-200 block">
              {pinConfigurado ? 'Mantener protección por PIN' : 'Activar protección por PIN'}
            </span>
            <span className="text-xs text-slate-500">Pide código de 4 dígitos al abrir la aplicación</span>
          </div>
          <input
            type="checkbox"
            checked={pinActivo}
            onChange={(e) => setPinActivo(e.target.checked)}
            className="w-5 h-5 accent-sky-600 rounded cursor-pointer"
          />
        </div>

        {pinConfigurado && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300 block">
              PIN actual (requerido para cambiar o desactivar)
            </label>
            <input
              type={mostrarPin ? 'text' : 'password'}
              maxLength={4}
              inputMode="numeric"
              required
              placeholder="****"
              value={pinActual}
              onChange={(e) => setPinActual(e.target.value.replace(/\D/g, ''))}
              className="w-full h-12 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-black text-lg tracking-widest text-center focus:ring-2 focus:ring-sky-500 outline-none"
            />
          </div>
        )}

        {pinActivo && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300 block">
              {pinConfigurado ? 'Nuevo PIN de 4 dígitos' : 'Configura tu PIN de 4 dígitos'}
            </label>
            <div className="relative flex items-center">
              <input
                type={mostrarPin ? 'text' : 'password'}
                maxLength={4}
                pattern="[0-9]{4}"
                inputMode="numeric"
                required={pinActivo}
                placeholder="****"
                value={nuevoPin}
                onChange={(e) => setNuevoPin(e.target.value.replace(/\D/g, ''))}
                className="w-full h-13 px-4 pr-12 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-black text-xl tracking-widest text-center focus:ring-2 focus:ring-sky-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setMostrarPin(!mostrarPin)}
                className="absolute right-3 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                title={mostrarPin ? 'Ocultar dígitos' : 'Ver dígitos'}
              >
                {mostrarPin ? <EyeOff className="w-5 h-5 text-sky-500" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="submit"
            className="min-h-12 h-auto py-2.5 px-3 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-2xl text-xs sm:text-sm leading-tight shadow transition active:scale-95"
          >
            Guardar Configuración
          </button>

          {pinConfigurado && (
            <button
              type="button"
              onClick={onBloquearApp}
              className="min-h-12 h-auto py-2.5 px-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs sm:text-sm leading-tight transition active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>Bloquear App Ahora</span>
            </button>
          )}
        </div>
      </form>
    </SeccionDesplegable>
  );
}
