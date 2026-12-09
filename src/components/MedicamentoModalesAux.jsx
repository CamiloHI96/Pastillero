import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { obtenerUnidadStock } from '../utils/formatoUtils';
import { useModalDialog } from './FeedbackUI';

/**
 * Diálogo nativo de confirmación cuando se intenta crear un medicamento ya activo.
 */
export function ModalDuplicado({ modalDuplicado, onSumarStock, onCrearSeparado, onCerrar }) {
  const dialogRef = useModalDialog(Boolean(modalDuplicado));
  if (!modalDuplicado) return null;
  const { medicamentoExistente, nuevoMedicamento } = modalDuplicado;
  const unidad = obtenerUnidadStock(medicamentoExistente.tipoFormato);

  return (
    <dialog
      ref={dialogRef}
      onCancel={onCerrar}
      onClick={(e) => { if (e.target === dialogRef.current) onCerrar(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-amber-300 dark:border-amber-700 space-y-4 backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm no-scrollbar"
    >
      <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-black text-center text-slate-900 dark:text-white">
        Medicamento Ya Registrado
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-300 text-center leading-relaxed">
        Ya tienes activo <strong>"{medicamentoExistente.nombre}"</strong> con {medicamentoExistente.stock} {unidad}.
        <br /><br />
        ¿Deseas sumar las <strong>{nuevoMedicamento.stock} unidades</strong> al inventario existente?
      </p>
      <div className="space-y-2 pt-2">
        <button
          onClick={onSumarStock}
          className="w-full min-h-14 h-auto py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-sm leading-snug shadow transition"
        >
          Sí, sumar al stock existente ({medicamentoExistente.stock + nuevoMedicamento.stock} {unidad})
        </button>
        <button
          onClick={onCrearSeparado}
          className="w-full min-h-12 h-auto py-2.5 px-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold rounded-2xl text-xs leading-snug"
        >
          Crear como nuevo tratamiento separado
        </button>
        <button
          onClick={onCerrar}
          className="w-full py-2 text-slate-400 font-medium text-xs hover:text-slate-600"
        >
          Cancelar
        </button>
      </div>
    </dialog>
  );
}

/**
 * Diálogo manual de recarga o corrección de inventario para digitar el valor exacto.
 */
export function ModalRecarga({ medicamento, onRecargar, onCerrar }) {
  const dialogRef = useModalDialog(Boolean(medicamento));
  const [modo, setModo] = useState('sumar'); // 'sumar' | 'establecer'
  const [valor, setValor] = useState('');

  useEffect(() => {
    if (!medicamento) return;
    setModo('sumar');
    setValor('');
  }, [medicamento]);

  if (!medicamento) return null;

  const actual = Math.max(0, Number(medicamento.stock) || 0);
  const numeroIngresado = Math.max(0, parseInt(valor, 10) || 0);
  const resultadoPrevio = modo === 'sumar' ? actual + numeroIngresado : numeroIngresado;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (valor === '') return;
    onRecargar(numeroIngresado, modo);
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={onCerrar}
      onClick={(e) => { if (e.target === dialogRef.current) onCerrar(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-300 dark:border-slate-800 space-y-4 backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm no-scrollbar"
    >
      <div className="space-y-1">
        <h3 className="text-lg font-black text-slate-900 dark:text-white">
          Inventario: {medicamento.nombre}
        </h3>
        <p className="text-xs text-slate-500">
          Tienes <strong className="text-slate-700 dark:text-slate-200">{actual} {obtenerUnidadStock(medicamento.tipoFormato)}</strong> registradas actualmente.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => { setModo('sumar'); setValor(''); }}
          className={`h-10 rounded-xl text-xs font-bold transition ${
            modo === 'sumar' ? 'bg-white dark:bg-slate-900 text-sky-600 shadow-sm' : 'text-slate-500'
          }`}
        >
          Sumar compra
        </button>
        <button
          type="button"
          onClick={() => { setModo('establecer'); setValor(String(actual)); }}
          className={`h-10 rounded-xl text-xs font-bold transition ${
            modo === 'establecer' ? 'bg-white dark:bg-slate-900 text-sky-600 shadow-sm' : 'text-slate-500'
          }`}
        >
          Corregir total
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
            {modo === 'sumar' ? '¿Cuántas unidades deseas agregar?' : 'Escribe la cantidad real exacta en caja:'}
          </label>
          <input
            type="number"
            min="0"
            autoFocus
            placeholder="0"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            className="w-full h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-black text-2xl text-center outline-none focus:ring-2 focus:ring-sky-500"
          />
          {valor !== '' && (
            <p className="text-xs text-center font-bold text-sky-600 dark:text-sky-400">
              Quedará en {resultadoPrevio} {obtenerUnidadStock(medicamento.tipoFormato)}
            </p>
          )}
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onCerrar}
            className="flex-1 h-12 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold text-xs"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={valor === ''}
            className="flex-1 h-12 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-md"
          >
            <Check className="w-4 h-4" />
            <span>Guardar</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
