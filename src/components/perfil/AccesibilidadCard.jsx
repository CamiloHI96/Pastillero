import React from 'react';
import { Type, Contrast, Sparkles, Eye } from 'lucide-react';
import { SeccionDesplegable } from '../FeedbackUI';

const OPCIONES_A11Y = [
  {
    key: 'modoGrande',
    titulo: 'Modo Letra Grande',
    descripcion: 'Amplía el tamaño de texto, botones y menús en toda la aplicación.',
    Icon: Type,
    colorBox: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
  },
  {
    key: 'altoContraste',
    titulo: 'Alto Contraste',
    descripcion: 'Refuerza bordes, oscurece textos y resalta el foco visual (ideal bajo sol o baja visión).',
    Icon: Contrast,
    colorBox: 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300'
  },
  {
    key: 'reducirMovimiento',
    titulo: 'Reducir Animaciones',
    descripcion: 'Desactiva pulsos y transiciones entre pantallas para lectura más cómoda.',
    Icon: Sparkles,
    colorBox: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
  }
];

/**
 * Panel desplegable e interactivo de accesibilidad global con interruptores táctiles inmediatos.
 */
export default function AccesibilidadCard({ preferencias, onCambiarPreferencia }) {
  return (
    <SeccionDesplegable
      titulo="Accesibilidad Visual"
      subtitulo="Tamaño de letra, contraste y movimiento"
      icono={Eye}
      iconBgClass="bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300"
    >
      <div className="space-y-3">
        {OPCIONES_A11Y.map(({ key, titulo, descripcion, Icon, colorBox }) => {
          const activo = Boolean(preferencias?.[key]);
          return (
            <button
              key={key}
              type="button"
              role="switch"
              aria-checked={activo}
              onClick={() => onCambiarPreferencia && onCambiarPreferencia(key, !activo)}
              className={`w-full flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition active:scale-[0.99] ${
                activo
                  ? 'bg-sky-50/80 dark:bg-sky-950/40 border-sky-400 dark:border-sky-700'
                  : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${colorBox}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
                      {titulo}
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      activo
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 block leading-snug">
                    {descripcion}
                  </span>
                </div>
              </div>

              <span
                aria-hidden="true"
                className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 flex items-center ${
                  activo ? 'bg-sky-600 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>
          );
        })}
      </div>
    </SeccionDesplegable>
  );
}
