import React, { useState, useEffect, useRef } from 'react';
import { Lock, Delete, AlertCircle, HeartPulse, ShieldAlert, Fingerprint, Eye, EyeOff } from 'lucide-react';
import { autenticarConBiometria } from '../utils/biometria';
import { registrarLog } from '../utils/logger';
import {
  verificarPinSeguro,
  obtenerEstadoBloqueoPin,
  registrarIntentoFallidoPin,
  limpiarBloqueoPin
} from '../utils/seguridadCrypto';

const MAX_INTENTOS_FALLIDOS = 5;

export default function PinLockScreen({ onDesbloquear, onAbrirSOS }) {
  const [pinIngresado, setPinIngresado] = useState('');
  const [errorPin, setErrorPin] = useState(false);
  const [tieneHuella, setTieneHuella] = useState(false);
  const [mostrarPin, setMostrarPin] = useState(false);
  const [segundosBloqueo, setSegundosBloqueo] = useState(() => obtenerEstadoBloqueoPin().segundosBloqueo);
  const timeoutRef = useRef(null);

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  useEffect(() => {
    if (segundosBloqueo <= 0) return;
    const timer = setInterval(() => {
      const { segundosBloqueo: restante } = obtenerEstadoBloqueoPin();
      setSegundosBloqueo(restante);
    }, 500);
    return () => clearInterval(timer);
  }, [segundosBloqueo]);

  useEffect(() => {
    const activada = localStorage.getItem('pastillero_biometria_activada') === 'true';
    setTieneHuella(activada);

    // Intentar autenticación biométrica automática si está habilitada
    if (activada) {
      autenticarConBiometria().then(exito => {
        if (exito) {
          limpiarBloqueoPin();
          onDesbloquear('Biometría');
        }
      });
    }
  }, [onDesbloquear]);

  const handleTecla = async (num) => {
    if (segundosBloqueo > 0 || pinIngresado.length >= 4) return;
    const nuevoPin = pinIngresado + num;
    setPinIngresado(nuevoPin);
    setErrorPin(false);

    if (nuevoPin.length === 4) {
      const valido = await verificarPinSeguro(nuevoPin);
      if (valido) {
        limpiarBloqueoPin();
        timeoutRef.current = setTimeout(() => onDesbloquear('PIN'), 150);
      } else {
        const estado = registrarIntentoFallidoPin(undefined, Date.now(), MAX_INTENTOS_FALLIDOS);
        registrarLog('SEGURIDAD', 'PIN_INCORRECTO', `Intento fallido (${estado.bloqueoActivado ? 'límite alcanzado' : `${estado.intentosFallidos}/${MAX_INTENTOS_FALLIDOS}`})`);
        if (estado.bloqueoActivado) {
          setSegundosBloqueo(estado.segundosBloqueo);
          registrarLog('SEGURIDAD', 'PIN_BLOQUEO_TEMPORAL', `Espera de ${estado.segundosBloqueo}s (nivel ${estado.escalon})`);
        }
        timeoutRef.current = setTimeout(() => {
          setErrorPin(true);
          setPinIngresado('');
        }, 250);
      }
    }
  };

  const handleBorrar = () => {
    setPinIngresado(prev => prev.slice(0, -1));
    setErrorPin(false);
  };

  const handlePedirHuella = async () => {
    const ok = await autenticarConBiometria();
    if (ok) {
      limpiarBloqueoPin();
      onDesbloquear('Biometría');
    }
  };

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto no-scrollbar bg-slate-950 text-white flex flex-col justify-between p-4 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] animate-in fade-in duration-300">
      {/* Barra Superior con Bypass SOS */}
      <div className="flex justify-between items-center w-full max-w-sm mx-auto pt-1">
        <div className="flex items-center gap-2 text-sky-400">
          <HeartPulse className="w-5 h-5" />
          <span className="font-bold text-sm tracking-wide">Pastillero Protegido</span>
        </div>

        {/* Botón Rojo Bypass SOS para Paramédicos */}
        <button
          onClick={onAbrirSOS}
          type="button"
          className="flex items-center gap-1.5 bg-red-600/90 hover:bg-red-600 active:scale-95 text-white font-extrabold px-3 py-1.5 rounded-xl shadow-lg shadow-red-600/30 text-xs border border-red-500/50"
        >
          <AlertCircle className="w-4 h-4 animate-pulse" />
          <span>Ficha SOS</span>
        </button>
      </div>

      {/* Centro: Indicador de PIN */}
      <div className="w-full max-w-xs mx-auto text-center space-y-3 [@media(max-height:700px)]:space-y-2 my-auto">
        <div className="w-14 h-14 [@media(max-height:700px)]:w-12 [@media(max-height:700px)]:h-12 rounded-3xl bg-slate-900 border border-slate-800 text-sky-400 flex items-center justify-center mx-auto shadow-inner">
          <Lock className="w-7 h-7" />
        </div>

        <div>
          <h2 className="text-xl font-black tracking-tight">Ingresa tu PIN</h2>
          <p className="text-xs text-slate-400 mt-1">
            Protección de datos médicos personales
          </p>
        </div>

        {/* Indicadores de Dígitos con Botón de Ver/Ocultar (Ojito) */}
        <div className="flex items-center justify-center gap-2">
          <div className={`flex justify-center gap-2.5 py-1 ${errorPin ? 'animate-bounce' : ''}`}>
            {[0, 1, 2, 3].map((idx) => {
              const tieneDigito = pinIngresado.length > idx;
              const digito = pinIngresado[idx];
              return (
                <div
                  key={idx}
                  className={`w-12 h-14 rounded-2xl flex items-center justify-center text-2xl font-black transition-all duration-200 ${
                    errorPin
                      ? 'bg-red-500/20 border-2 border-red-500 text-red-300'
                      : tieneDigito
                      ? 'bg-slate-800 border-2 border-sky-400 text-white shadow-md shadow-sky-500/20'
                      : 'bg-slate-900 border border-slate-800 text-slate-600'
                  }`}
                >
                  {mostrarPin ? (tieneDigito ? digito : '·') : (tieneDigito ? '●' : '·')}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMostrarPin(!mostrarPin)}
            className="w-12 h-14 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition active:scale-95"
            title={mostrarPin ? 'Ocultar PIN' : 'Ver dígitos del PIN'}
            aria-label={mostrarPin ? 'Ocultar PIN' : 'Ver dígitos del PIN'}
          >
            {mostrarPin ? <EyeOff className="w-5 h-5 text-sky-400" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>

        {segundosBloqueo > 0 ? (
          <p className="text-xs font-bold text-amber-400 animate-in fade-in">
            Demasiados intentos. Espera {segundosBloqueo}s (SOS sigue disponible).
          </p>
        ) : errorPin && (
          <p className="text-xs font-bold text-red-400 animate-in fade-in">
            PIN incorrecto. Inténtalo de nuevo.
          </p>
        )}

        {/* Botón Acceder con Huella si está activada */}
        {tieneHuella && (
          <button
            onClick={handlePedirHuella}
            className="inline-flex items-center gap-2 py-2 px-4 rounded-full bg-slate-900 border border-sky-500/40 text-sky-400 text-xs font-bold hover:bg-slate-800 transition active:scale-95"
          >
            <Fingerprint className="w-4 h-4" />
            <span>Desbloquear con Huella</span>
          </button>
        )}
      </div>

      {/* Teclado Numérico */}
      <div className="w-full max-w-xs mx-auto space-y-2 pb-2 sm:pb-4">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              onClick={() => handleTecla(String(num))}
              className="h-14 [@media(min-height:740px)]:h-16 rounded-2xl bg-slate-900/90 active:bg-sky-600/30 active:scale-95 text-2xl font-bold text-slate-100 border border-slate-800/80 shadow transition flex items-center justify-center"
            >
              {num}
            </button>
          ))}

          {/* Botón Huella o SOS */}
          {tieneHuella ? (
            <button
              onClick={handlePedirHuella}
              className="h-14 [@media(min-height:740px)]:h-16 rounded-2xl bg-slate-900/90 text-sky-400 border border-slate-800 active:scale-95 font-bold flex flex-col items-center justify-center gap-0.5"
              title="Desbloquear con Huella"
            >
              <Fingerprint className="w-6 h-6" />
              <span className="text-[10px]">Huella</span>
            </button>
          ) : (
            <button
              onClick={onAbrirSOS}
              className="h-14 [@media(min-height:740px)]:h-16 rounded-2xl bg-red-950/40 text-red-400 border border-red-900/50 active:scale-95 font-bold text-xs flex flex-col items-center justify-center gap-0.5"
              title="Abrir ficha médica de emergencia"
            >
              <ShieldAlert className="w-5 h-5 text-red-500" />
              <span>SOS</span>
            </button>
          )}

          <button
            onClick={() => handleTecla('0')}
            className="h-14 [@media(min-height:740px)]:h-16 rounded-2xl bg-slate-900/90 active:bg-sky-600/30 active:scale-95 text-2xl font-bold text-slate-100 border border-slate-800/80 shadow transition flex items-center justify-center"
          >
            0
          </button>

          <button
            onClick={handleBorrar}
            className="h-14 [@media(min-height:740px)]:h-16 rounded-2xl bg-slate-900/90 active:bg-slate-800 active:scale-95 text-slate-400 border border-slate-800/80 shadow transition flex items-center justify-center"
            aria-label="Borrar dígito"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
