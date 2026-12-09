import React from 'react';
import { AlertCircle, ShieldCheck, HeartPulse, Lock, Sun, Moon, WifiOff } from 'lucide-react';

export default function Header({ 
  onOpenSOS, 
  onBloquearApp, 
  paciente,
  temaActual = 'auto',
  onAlternarTema,
  esOscuro = false,
  estaOnline = true
}) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-300 dark:border-slate-800 px-2.5 sm:px-4 py-2.5 sm:py-3 pt-[max(0.625rem,env(safe-area-inset-top))] shadow-sm">
      <div className="max-w-2xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Marca y Estado */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-sky-500/20 shrink-0">
            <HeartPulse className="w-4 h-4 min-[380px]:w-5 min-[380px]:h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              Pastillero
            </h1>
            <div className={`flex flex-wrap items-center gap-x-1 text-[10px] sm:text-[11px] font-medium leading-tight ${
              estaOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            }`}>
              {estaOnline ? (
                <>
                  <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span>Privado · Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span>Offline · Local</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Acciones: Alternar Tema, Bloquear PIN y Botón SOS */}
        <div className="flex items-center gap-1 min-[380px]:gap-1.5 sm:gap-2 shrink-0">
          {/* Botón Alternar Modo Claro / Modo Oscuro */}
          <button
            onClick={onAlternarTema}
            type="button"
            title={esOscuro ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
            className="p-2 sm:px-2.5 sm:py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition active:scale-95 border border-slate-300 dark:border-slate-700 flex items-center gap-1"
            aria-label="Cambiar tema claro u oscuro"
          >
            {esOscuro ? (
              <Sun className="w-4 h-4 text-amber-400 animate-spin-slow" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            )}
            <span className="hidden md:inline text-xs font-bold">
              {esOscuro ? 'Claro' : 'Oscuro'}
            </span>
          </button>

          {/* Botón de Bloqueo / Cerrar Sesión con Candado Visible */}
          <button
            onClick={onBloquearApp}
            type="button"
            title="Bloquear aplicación y cerrar sesión"
            className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition active:scale-95 border border-slate-300 dark:border-slate-700 text-xs font-bold"
            aria-label="Bloquear aplicación y cerrar sesión"
          >
            <Lock className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span className="hidden sm:inline">Bloquear</span>
          </button>

          {/* Botón Rojo Fijo SOS Gigante */}
          <button
            onClick={onOpenSOS}
            type="button"
            aria-label="Ficha de Emergencia SOS"
            className="flex items-center gap-1 min-[380px]:gap-1.5 sm:gap-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 active:scale-95 text-white font-extrabold px-2.5 min-[380px]:px-3 sm:px-3.5 py-2 rounded-2xl shadow-lg shadow-red-500/30 transition-all border border-red-400/30 shrink-0"
          >
            <AlertCircle className="w-4 h-4 animate-pulse shrink-0" />
            <span className="text-xs min-[380px]:text-sm tracking-wider">SOS</span>
          </button>
        </div>
      </div>
    </header>
  );
}
