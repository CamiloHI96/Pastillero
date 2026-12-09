import React from 'react';

/**
 * Skeleton Loader clínico que replica la silueta real de Pastillero (CLS = 0)
 * mientras IndexedDB carga los registros locales.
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
            <div className="w-10 h-10 rounded-2xl skeleton-shimmer" />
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
        {/* Banner Plan de Hoy */}
        <div className="rounded-3xl p-5 sm:p-6 bg-sky-500/10 dark:bg-sky-900/20 border border-sky-200/60 dark:border-sky-800/40 space-y-3">
          <div className="flex items-center justify-between">
            <div className="w-36 h-3.5 rounded-md skeleton-shimmer" />
            <div className="w-16 h-5 rounded-full skeleton-shimmer" />
          </div>
          <div className="w-44 h-7 rounded-xl skeleton-shimmer" />
          <div className="w-56 h-3 rounded-md skeleton-shimmer" />
        </div>

        {/* Selector rápido de 7 días */}
        <div className="grid grid-cols-7 gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-14 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300/70 dark:border-slate-800 skeleton-shimmer" />
          ))}
        </div>

        {/* Tarjetas de toma simuladas */}
        {[0, 1].map(card => (
          <div
            key={card}
            className="bg-white dark:bg-slate-800/80 rounded-3xl p-4 sm:p-5 border border-slate-300 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="w-20 h-5 rounded-full skeleton-shimmer" />
              <div className="w-14 h-4 rounded-lg skeleton-shimmer" />
            </div>
            <div className="w-48 h-6 rounded-xl skeleton-shimmer" />
            <div className="w-32 h-3.5 rounded-md skeleton-shimmer" />
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/50">
              <div className="h-12 rounded-2xl bg-emerald-500/15 skeleton-shimmer" />
              <div className="h-12 rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        ))}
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
