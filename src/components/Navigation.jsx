import React from 'react';
import { Calendar, Pill, History, User } from 'lucide-react';

export default function Navigation({ tabActiva, setTabActiva, hayStockBajo = false }) {
  const tabs = [
    { id: 'hoy', etiqueta: 'Hoy', icono: Calendar },
    { id: 'medicamentos', etiqueta: 'Medicamentos', icono: Pill, alerta: hayStockBajo },
    { id: 'historial', etiqueta: 'Historial', icono: History },
    { id: 'perfil', etiqueta: 'Perfil', icono: User },
  ];

  return (
    <nav 
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-300 dark:border-slate-800 px-2 sm:px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
        {tabs.map((tab) => {
          const Icono = tab.icono;
          const activa = tabActiva === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setTabActiva(tab.id)}
              aria-current={activa ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all ${
                activa
                  ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 font-black scale-105'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-semibold'
              }`}
            >
              <span className="relative inline-flex mb-1">
                <Icono className={`w-5 h-5 ${activa ? 'stroke-[2.5]' : 'stroke-2'}`} />
                {tab.alerta && (
                  <span
                    aria-label="Inventario bajo"
                    className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900"
                  />
                )}
              </span>
              <span className="text-[10px] tracking-tight">{tab.etiqueta}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
