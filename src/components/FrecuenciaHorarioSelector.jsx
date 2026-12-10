import React from 'react';

const DIAS_SEMANA_OPCIONES = [
  { id: 1, label: 'Lun' },
  { id: 2, label: 'Mar' },
  { id: 3, label: 'Mié' },
  { id: 4, label: 'Jue' },
  { id: 5, label: 'Vie' },
  { id: 6, label: 'Sáb' },
  { id: 0, label: 'Dom' }
];

const REGIMENES = [
  { id: 'diario', label: 'Diario', sub: 'Cada X horas' },
  { id: 'dias_semana', label: 'Días Fijos', sub: '2-3 por semana' },
  { id: 'semanal', label: 'Semanal', sub: '1 día / semana' },
  { id: 'quincenal', label: 'Quincenal', sub: 'Cada 15 días' },
  { id: 'mensual', label: 'Mensual', sub: '1 vez al mes' }
];

const PAUTAS_DIARIAS = [
  { id: '1_dia', label: 'Cada 24 horas', sub: '1 vez al día' },
  { id: '2_dia', label: 'Cada 12 horas', sub: '2 veces al día' },
  { id: '3_dia', label: 'Cada 8 horas', sub: '3 veces al día' },
  { id: '4_dia', label: 'Cada 6 horas', sub: '4 veces al día' },
  { id: '6_dia', label: 'Cada 4 horas', sub: '6 veces al día' }
];

/**
 * Selector limpio de frecuencia clínica sin reloj ni horas fijas obligatorias.
 */
export default function FrecuenciaHorarioSelector({
  tipoFrecuencia,
  onCambiarTipoFrecuencia,
  pauta,
  onCambiarPauta,
  diasSemana,
  onToggleDiaSemana,
  fechaInicioCiclo,
  onCambiarFechaInicioCiclo,
  diaMes,
  onCambiarDiaMes
}) {
  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
          ¿Con qué frecuencia lo tomas?
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {REGIMENES.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onCambiarTipoFrecuencia(tab.id)}
              className={`min-w-0 p-3 rounded-2xl border text-center transition active:scale-95 ${
                tipoFrecuencia === tab.id
                  ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-500 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/30'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="block font-black text-xs sm:text-sm leading-tight">{tab.label}</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{tab.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {tipoFrecuencia === 'diario' && (
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-300 dark:border-slate-700 space-y-2.5">
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
            ¿Cada cuántas horas?
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PAUTAS_DIARIAS.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => onCambiarPauta(p.id)}
                className={`min-w-0 p-3 rounded-2xl border text-left font-bold text-xs sm:text-sm transition active:scale-95 ${
                  pauta === p.id
                    ? 'border-sky-500 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/30 shadow-sm'
                    : 'border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="block leading-tight">{p.label}</span>
                <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">{p.sub}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {(tipoFrecuencia === 'dias_semana' || tipoFrecuencia === 'semanal') && (
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-300 dark:border-slate-700 space-y-2">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
            {tipoFrecuencia === 'semanal' ? 'Elige 1 solo día de la semana:' : 'Elige los días fijos de la semana:'}
          </span>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {DIAS_SEMANA_OPCIONES.map(d => {
              const seleccionado = tipoFrecuencia === 'semanal' ? diasSemana[0] === d.id : diasSemana.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onToggleDiaSemana(d.id)}
                  className={`h-11 px-0.5 rounded-xl font-black text-[11px] sm:text-xs transition ${
                    seleccionado
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tipoFrecuencia === 'quincenal' && (
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-300 dark:border-slate-700 space-y-2">
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
            Fecha de inicio o próxima dosis (cada 15 días):
          </label>
          <input
            type="date"
            value={fechaInicioCiclo}
            onChange={(e) => onCambiarFechaInicioCiclo(e.target.value)}
            className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm"
          />
        </div>
      )}

      {tipoFrecuencia === 'mensual' && (
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-300 dark:border-slate-700 space-y-2">
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
            Día del mes (1 al 31):
          </label>
          <input
            type="number"
            min="1"
            max="31"
            value={diaMes}
            onChange={(e) => onCambiarDiaMes(e.target.value)}
            className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-base"
          />
        </div>
      )}
    </div>
  );
}
