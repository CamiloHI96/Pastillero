import React from 'react';
import { BellRing, AlarmClockCheck, CheckCircle2, X } from 'lucide-react';
import { ModalDialog } from './FeedbackUI';
import { necesitaPermisosAlarmasNativas } from '../platform/alarmas';
import { esAndroidNativo, esPlataformaNativa } from '../platform/entorno';

/**
 * Diálogo inicial y no bloqueante para habilitar notificaciones y alarmas exactas de medicamentos.
 */
export default function PermisosAlarmasDialog({
  abierto,
  estadoPermisoAlarmas,
  onSolicitarPermiso,
  onAbrirAjusteExacto,
  onCerrar
}) {
  if (!abierto) return null;

  const { faltaPermiso, faltaExacto } = necesitaPermisosAlarmasNativas(
    estadoPermisoAlarmas,
    esPlataformaNativa(),
    esAndroidNativo()
  );
  const mostrarBloqueExacto = esAndroidNativo();

  return (
    <ModalDialog
      abierto={abierto}
      onClose={onCerrar}
      ariaLabel="Activar notificaciones y alarmas de medicamentos"
      className="fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-300 dark:border-slate-700 shadow-2xl p-0 overflow-hidden backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-6 space-y-4 text-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
              <BellRing className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black leading-tight">
                Activa avisos de tus medicamentos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Para que tus dosis suenen a la hora exacta aunque cierres la app.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar asistente de permisos"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
            faltaPermiso
              ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
              : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
          }`}>
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-black block">1. Notificaciones</span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block leading-snug">
                {faltaPermiso
                  ? 'Necesarias para mostrar los recordatorios en pantalla.'
                  : 'Activadas correctamente en este dispositivo.'}
              </span>
            </div>
            {faltaPermiso ? (
              <button
                type="button"
                onClick={onSolicitarPermiso}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shrink-0 transition active:scale-95"
              >
                Permitir
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Lista</span>
              </span>
            )}
          </div>

          {mostrarBloqueExacto && (
            <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
              faltaExacto
                ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
            }`}>
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                  <AlarmClockCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>2. Alarmas y recordatorios</span>
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300 block leading-snug">
                  {faltaExacto
                    ? 'Permite que suene justo a tiempo en Android sin retrasos.'
                    : 'Alarmas exactas habilitadas.'}
                </span>
              </div>
              {faltaExacto ? (
                <button
                  type="button"
                  onClick={onAbrirAjusteExacto}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shrink-0 transition active:scale-95"
                >
                  Activar
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Lista</span>
                </span>
              )}
            </div>
          )}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Si ya rechazaste notificaciones antes en Android, actívalas en{' '}
          <strong>Ajustes del teléfono → Aplicaciones → Pastillero → Notificaciones</strong>.
        </p>

        <button
          type="button"
          onClick={onCerrar}
          className="w-full min-h-11 py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95"
        >
          Continuar por ahora
        </button>
      </div>
    </ModalDialog>
  );
}
