import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { FORMATO_META, FORMATOS_SELECCIONABLES } from '../utils/formatoUtils';

const SUGERENCIAS_INDICACION = [
  'En ayunas',
  'Con el desayuno',
  'Con el almuerzo',
  'Antes de dormir'
];

/**
 * Página 1 del formulario de medicamento: datos principales, presentación e inventario con controles táctiles.
 */
export default function MedicamentoPaso1({
  nombre,
  onChangeNombre,
  dosis,
  onChangeDosis,
  proposito,
  onChangeProposito,
  indicacionToma,
  onChangeIndicacionToma,
  tipoFormato,
  onChangeTipoFormato,
  stock,
  onChangeStock
}) {
  const stockNum = Math.max(0, parseInt(stock, 10) || 0);
  const ajustarStock = (delta) => onChangeStock(String(Math.max(0, stockNum + delta)));

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
          Nombre del medicamento *
        </label>
        <input
          type="text"
          autoFocus
          placeholder="Ej: Acetaminofén, Losartán, Omeprazol..."
          value={nombre}
          onChange={(e) => onChangeNombre(e.target.value)}
          className="w-full h-13 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-base focus:ring-2 focus:ring-sky-500 outline-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
            Dosis o concentración
          </label>
          <input
            type="text"
            placeholder="Ej: 500 mg, 50 mg..."
            value={dosis}
            onChange={(e) => onChangeDosis(e.target.value)}
            className="w-full h-12 sm:h-13 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-base focus:ring-2 focus:ring-sky-500 outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
            ¿Para qué sirve?
          </label>
          <input
            type="text"
            placeholder="Ej: Presión arterial, estómago..."
            value={proposito}
            onChange={(e) => onChangeProposito(e.target.value)}
            className="w-full h-12 sm:h-13 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium text-sm sm:text-base focus:ring-2 focus:ring-sky-500 outline-none"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
          Indicación o momento de toma (opcional)
        </label>
        <input
          type="text"
          placeholder="Ej: Con comidas, en ayunas, evitar de noche..."
          value={indicacionToma}
          onChange={(e) => onChangeIndicacionToma(e.target.value)}
          className="w-full h-12 sm:h-13 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium text-sm sm:text-base focus:ring-2 focus:ring-sky-500 outline-none"
        />
        <div className="flex flex-wrap gap-1.5">
          {SUGERENCIAS_INDICACION.map((sug) => {
            const seleccionada = indicacionToma.trim().toLowerCase() === sug.toLowerCase();
            return (
              <button
                key={sug}
                type="button"
                onClick={() => onChangeIndicacionToma(seleccionada ? '' : sug)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 ${
                  seleccionada
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                }`}
              >
                {sug}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-bold text-slate-700 dark:text-slate-200 block">
          ¿Cómo viene presentado?
        </label>
        <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-5 gap-2">
          {FORMATOS_SELECCIONABLES.map((fmt) => {
            const meta = FORMATO_META[fmt];
            const Icon = meta.Icon;
            const activo = tipoFormato === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => onChangeTipoFormato(fmt)}
                className={`min-w-0 min-h-13 py-2.5 px-2 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
                  activo
                    ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-500 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/30'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${meta.colorClass} shrink-0`} />
                <span className="leading-none">{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Unidades en caja
          </label>
          <div className="flex items-center gap-1.5">
            {[10, 30].map(inc => (
              <button
                key={inc}
                type="button"
                onClick={() => ajustarStock(inc)}
                className="px-2.5 py-1 rounded-xl text-xs font-black bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300 active:scale-95"
              >
                +{inc}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => ajustarStock(-1)}
            aria-label="Restar 1 al inventario"
            className="w-12 h-12 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 font-black active:scale-95 shrink-0"
          >
            <Minus className="w-5 h-5" />
          </button>
          <input
            type="number"
            min="0"
            placeholder="0"
            value={stock}
            onChange={(e) => onChangeStock(e.target.value)}
            className="flex-1 min-w-0 h-12 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-black text-lg text-center focus:ring-2 focus:ring-sky-500 outline-none"
          />
          <button
            type="button"
            onClick={() => ajustarStock(1)}
            aria-label="Sumar 1 al inventario"
            className="w-12 h-12 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 font-black active:scale-95 shrink-0"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
