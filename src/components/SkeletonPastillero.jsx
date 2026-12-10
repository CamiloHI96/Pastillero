import React from 'react';
import { Pill } from 'lucide-react';

/**
 * Tarjeta esqueleto con silueta de medicamento (ícono de pastilla, dosis, horario e indicación).
 */
function TarjetaMedicamentoSkeleton({ mostrarDosBotones = false }) {
  return (
    <div className="bg-white dark:bg-slate-800/80 rounded-3xl p-4 sm:p-5 border border-slate-300 dark:border-slate-800 space-y-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-2xl bg-sky-100/80 dark:bg-sky-900/40 text-sky-500/60 dark:text-sky-400/60 flex items-center justify-center shrink-0">
            <Pill className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="w-40 max-w-full h-5 rounded-xl skeleton-shimmer" />
            <div className="w-28 h-3.5 rounded-lg skeleton-shimmer" />
            <div className="flex items-center gap-1.5">
              <div className="w-20 h-5 rounded-xl bg-sky-500/15 skeleton-shimmer" />
              <div className="w-16 h-5 rounded-xl skeleton-shimmer" />
            </div>
          </div>
        </div>
        <div className="w-20 h-10 rounded-2xl bg-emerald-500/15 skeleton-shimmer shrink-0" />
      </div>

      <div className="h-9 rounded-2xl bg-emerald-500/10 border border-emerald-200/50 dark:border-emerald-900/40 skeleton-shimmer" />

      {mostrarDosBotones && (
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/50">
          <div className="h-10 rounded-xl skeleton-shimmer" />
          <div className="h-10 rounded-xl skeleton-shimmer" />
        </div>
      )}
    </div>
  );
}

/**
 * Skeleton inline para transiciones lazy entre pestañas (sin duplicar cabecera ni barra inferior).
 */
export function SkeletonContenidoVista() {
  return (
    <div className="space-y-4 animate-in fade-in" aria-busy="true" aria-label="Cargando sección">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="w-44 h-6 rounded-xl skeleton-shimmer" />
          <div className="w-32 h-3 rounded-md skeleton-shimmer" />
        </div>
        <div className="w-28 h-11 rounded-2xl bg-sky-500/20 skeleton-shimmer shrink-0" />
      </div>

      <div className="h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 skeleton-shimmer" />

      <div className="space-y-3">
        <TarjetaMedicamentoSkeleton />
        <TarjetaMedicamentoSkeleton />
        <TarjetaMedicamentoSkeleton mostrarDosBotones />
      </div>
    </div>
  );
}

/**
 * Skeleton Loader clínico que replica la silueta real de Pastillero (CLS = 0)
 * mientras la base local SQLite carga los registros.
 */
export default function SkeletonPastillero() {
  return (
    <div
      className="min-h-[100dvh] bg-slate-100 dark:bg-slate-950 flex flex-col"
      aria-busy="true"
      aria-label="Cargando plan de medicamentos"
    >
      {/* Cabecera simulada */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-300 dark:border-slate-800 px-3 sm:px-4 py-3 pt-[max(0.625rem,env(safe-area-inset-top))]">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-sky-600/70 dark:text-sky-300/70 flex items-center justify-center">
              <Pill className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <div className="w-24 h-4 rounded-lg skeleton-shimmer" />
              <div className="w-28 h-2.5 rounded-md skeleton-shimmer" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl skeleton-shimmer" />
            <div className="w-20 h-9 rounded-2xl bg-rose-500/20 skeleton-shimmer" />
          </div>
        </div>
      </div>

      {/* Cuerpo principal simulado */}
      <div className="flex-1 max-w-2xl w-full mx-auto p-3 sm:p-6 space-y-5">
        <div className="rounded-3xl p-5 sm:p-6 bg-sky-500/10 dark:bg-sky-900/20 border border-sky-200/60 dark:border-sky-800/40 space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-36 h-3.5 rounded-md skeleton-shimmer" />
            <div className="w-16 h-5 rounded-full skeleton-shimmer" />
          </div>
          <div className="w-44 h-7 rounded-xl skeleton-shimmer" />
          <div className="w-56 h-3 rounded-md skeleton-shimmer" />
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-14 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300/70 dark:border-slate-800 skeleton-shimmer" />
          ))}
        </div>

        <TarjetaMedicamentoSkeleton />
        <TarjetaMedicamentoSkeleton />
      </div>

      {/* Barra inferior simulada */}
      <div className="bg-white dark:bg-slate-900 border-t border-slate-300 dark:border-slate-800 px-3 py-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-md mx-auto grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map(tab => (
            <div key={tab} className="h-11 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      </div>
    </div>
  );
}
