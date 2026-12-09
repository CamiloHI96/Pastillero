import React, { useState, useMemo } from 'react';
import { X, Download, Copy, Check, Upload, Sparkles, AlertTriangle, ShieldCheck, Wand2 } from 'lucide-react';
import {
  exportarPlanMedicamentosParaIA,
  parsearYValidarPlanIA,
  auditarConflictosPlanIA,
  FRANJAS_DIA
} from '../utils/horariosPlan';
import { aplicarPlanHorariosIA, leerArchivoTextoSeguro } from '../db/operaciones';
import { formatearFechaLocalISO } from '../utils/timeUtils';
import { descargarArchivoTexto } from '../utils/archivoUtils';
import { registrarLog } from '../utils/logger';
import { useCopiarConConfirmacion } from '../utils/uiHooks';
import { AlertBanner, useModalDialog } from './FeedbackUI';
import PanelAlarmasNativas from './PanelAlarmasNativas';

const FRANJAS_EDITABLES = FRANJAS_DIA.filter(f => f.id !== 'durante_dia');

/**
 * Modal nativo para exportar solo medicamentos con prompt IA, revisar/corregir choques e importar horarios.
 */
export default function PlanHorariosIAModal({ abierto, medicamentosActivos = [], onCerrar, onAplicado }) {
  const dialogRef = useModalDialog(abierto);
  const [modo, setModo] = useState('exportar');
  const [copiado, copiarPrompt] = useCopiarConConfirmacion(2500);
  const [textoJson, setTextoJson] = useState('');
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [aplicando, setAplicando] = useState(false);

  const jsonString = useMemo(
    () => (abierto ? JSON.stringify(exportarPlanMedicamentosParaIA(medicamentosActivos), null, 2) : ''),
    [abierto, medicamentosActivos]
  );
  const alertasVivas = useMemo(
    () => (vistaPrevia?.coincidencias ? auditarConflictosPlanIA(vistaPrevia.coincidencias) : []),
    [vistaPrevia]
  );
  const medicamentosParaCalendario = useMemo(() => {
    if (vistaPrevia?.coincidencias?.length) {
      return vistaPrevia.coincidencias.map(c => {
        const orig = medicamentosActivos.find(m => m.id === c.id) || {};
        return { ...orig, ...c, activo: true };
      });
    }
    return medicamentosActivos;
  }, [vistaPrevia, medicamentosActivos]);

  if (!abierto) return null;

  const handleDescargarJson = () => {
    descargarArchivoTexto(`Pastillero_Medicamentos_IA_${formatearFechaLocalISO()}.json`, jsonString, 'application/json;charset=utf-8');
    registrarLog('FARMACO', 'PLAN_MEDICAMENTOS_EXPORTADO', `${medicamentosActivos.length} medicamentos exportados para IA`);
  };

  const handleCopiarPrompt = async () => {
    const ok = await copiarPrompt(jsonString);
    if (ok) {
      registrarLog('FARMACO', 'PLAN_MEDICAMENTOS_COPIADO', `${medicamentosActivos.length} medicamentos + prompt copiados`);
    } else {
      setErrorMsg('No se pudo copiar automáticamente. Usa Descargar .json.');
    }
  };

  const procesarTextoImportado = (raw) => {
    setTextoJson(raw);
    setErrorMsg('');
    if (!raw.trim()) {
      setVistaPrevia(null);
      return;
    }
    try {
      setVistaPrevia(parsearYValidarPlanIA(raw, medicamentosActivos));
    } catch (err) {
      setVistaPrevia(null);
      setErrorMsg(err.message || 'JSON inválido.');
    }
  };

  const handleArchivoJson = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    try {
      const contenido = await leerArchivoTextoSeguro(archivo);
      procesarTextoImportado(contenido);
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo leer el archivo seleccionado.');
    } finally {
      e.target.value = '';
    }
  };

  const actualizarTomaVistaPrevia = (idMed, idxToma, nuevoBloque, nuevaHora) => {
    setVistaPrevia((prev) => {
      if (!prev) return prev;
      const nuevas = prev.coincidencias.map((c) => {
        if (c.id !== idMed) return c;
        const bloques = [...c.bloquesHorarios];
        const horas = [...c.horasSugeridas];
        if (nuevoBloque !== null) bloques[idxToma] = nuevoBloque;
        if (nuevaHora !== null) horas[idxToma] = nuevaHora;
        return { ...c, bloquesHorarios: bloques, horasSugeridas: horas };
      });
      return { ...prev, coincidencias: nuevas };
    });
  };

  const handleAplicarPlan = async () => {
    if (!vistaPrevia?.coincidencias?.length || aplicando) return;
    setAplicando(true);
    try {
      const totalAplicados = vistaPrevia.coincidencias.length;
      await aplicarPlanHorariosIA(vistaPrevia.coincidencias);
      setTextoJson('');
      setVistaPrevia(null);
      await onAplicado?.(totalAplicados);
      onCerrar?.();
    } catch (err) {
      setErrorMsg(err.message || 'No se pudieron guardar los horarios.');
    } finally {
      setAplicando(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={onCerrar}
      onClick={(e) => { if (e.target === dialogRef.current) onCerrar(); }}
      aria-label="Organizar horarios de medicamentos con IA"
      className="m-0 sm:m-auto w-full sm:w-[calc(100%-2rem)] max-w-none sm:max-w-lg h-[100dvh] sm:h-auto max-h-none sm:max-h-[90dvh] bg-white dark:bg-slate-900 rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-slate-300 dark:border-slate-700 p-0 overflow-hidden backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col h-full sm:max-h-[90dvh]">
        <div className="px-4 sm:px-6 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
                Organizar Horarios (IA)
              </h3>
            </div>
            <button type="button" onClick={onCerrar} className="p-2 rounded-xl text-slate-400 hover:text-slate-700" aria-label="Cerrar">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => { setModo('exportar'); setErrorMsg(''); }}
              className={`min-h-9 py-1.5 px-2 rounded-xl text-xs font-bold transition ${
                modo === 'exportar' ? 'bg-white dark:bg-slate-900 text-sky-600 shadow-sm' : 'text-slate-500'
              }`}
            >
              1. Exportar Receta
            </button>
            <button
              type="button"
              onClick={() => { setModo('importar'); setErrorMsg(''); }}
              className={`min-h-9 py-1.5 px-2 rounded-xl text-xs font-bold transition ${
                modo === 'importar' ? 'bg-white dark:bg-slate-900 text-sky-600 shadow-sm' : 'text-slate-500'
              }`}
            >
              2. Importar Horario
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 space-y-4 text-xs text-slate-600 dark:text-slate-300">
          <AlertBanner tipo="error" mensaje={errorMsg} />

          {modo === 'exportar' ? (
            <>
              <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-1.5 text-sky-900 dark:text-sky-200">
                <p className="font-bold">100% Privado · Solo Medicamentos ({medicamentosActivos.length})</p>
                <p className="leading-relaxed">
                  Se exportan nombres, dosis y frecuencia real (cero datos personales, PIN ni historial), con un prompt universal para que la IA audite choques de todo el día en lenguaje claro y organice tus franjas.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDescargarJson}
                  className="min-h-12 h-auto py-2.5 px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-black flex items-center justify-center gap-2 shadow-sm transition active:scale-95"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Descargar .json</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopiarPrompt}
                  className="min-h-12 h-auto py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold flex items-center justify-center gap-2 transition active:scale-95"
                >
                  {copiado ? <Check className="w-4 h-4 text-emerald-500 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                  <span>{copiado ? '¡Copiado!' : 'Copiar para ChatGPT/Gemini'}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                <strong>Aviso:</strong> Esta guía es solo de organización horaria práctica. No sustituye las instrucciones de tu médico tratante.
              </p>

              <PanelAlarmasNativas medicamentos={medicamentosParaCalendario} compacto />
            </>
          ) : (
            <>
              <p className="leading-relaxed">
                Sube el archivo <code>.json</code> o pega la respuesta de la IA para revisar la auditoría, corregir cualquier franja u hora si deseas y aplicar a <strong>Hoy</strong>:
              </p>

              <label className="w-full min-h-11 py-2.5 px-4 rounded-2xl border border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 font-bold flex items-center justify-center gap-2 cursor-pointer transition active:scale-95">
                <Upload className="w-4 h-4 shrink-0" />
                <span>Subir archivo .json</span>
                <input type="file" accept=".json,application/json" onChange={handleArchivoJson} className="hidden" />
              </label>

              <textarea
                rows={4}
                value={textoJson}
                onChange={(e) => procesarTextoImportado(e.target.value)}
                placeholder='Pega aquí la respuesta JSON de la IA ({ "auditoria_ia": ..., "medicamentos": [...] })'
                className="w-full p-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px] outline-none focus:ring-2 focus:ring-sky-500"
              />

              {vistaPrevia?.auditoriaIA && (vistaPrevia.auditoriaIA.notas.length > 0 || vistaPrevia.auditoriaIA.chequeo) && (
                <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-black text-indigo-800 dark:text-indigo-200 text-[11px] uppercase">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Auto-auditoría de la IA</span>
                  </div>
                  {vistaPrevia.auditoriaIA.notas.map((n, i) => (
                    <p key={i} className="text-[11px] text-indigo-900 dark:text-indigo-200 leading-snug">• {n}</p>
                  ))}
                  {vistaPrevia.auditoriaIA.chequeo && (
                    <p className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">{vistaPrevia.auditoriaIA.chequeo}</p>
                  )}
                </div>
              )}

              {alertasVivas.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2">
                  <div className="flex items-center gap-1.5 font-black text-amber-900 dark:text-amber-200 text-[11px] uppercase">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{alertasVivas.length} {alertasVivas.length === 1 ? 'alerta horaria detectada' : 'alertas horarias detectadas'}</span>
                  </div>
                  {alertasVivas.map((al, i) => (
                    <div key={`${al.idMed}_${al.idx}_${i}`} className="flex items-start justify-between gap-2 text-[11px] text-amber-900 dark:text-amber-100">
                      <span className="leading-snug flex-1">{al.mensaje}</span>
                      <button
                        type="button"
                        onClick={() => actualizarTomaVistaPrevia(al.idMed, al.idx, al.bloqueSugerido, al.horaSugerida)}
                        className="px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-[10px] inline-flex items-center gap-1 shrink-0 active:scale-95"
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>Corregir</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {vistaPrevia && (
                <div className="space-y-2">
                  <h4 className="font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider text-[11px]">
                    Vista Previa editable ({vistaPrevia.coincidencias.length} medicamentos)
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto no-scrollbar">
                    {vistaPrevia.coincidencias.map((c) => (
                      <div key={c.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-slate-900 dark:text-white">{c.nombre}</span>
                          {c.cantidadPorToma > 0 && (
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                              {c.cantidadPorToma} {c.cantidadPorToma === 1 ? 'un.' : 'uns.'}/toma
                            </span>
                          )}
                        </div>
                        {c.proposito && <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">Para qué es: {c.proposito}</p>}
                        <div className="space-y-1.5">
                          {c.bloquesHorarios.map((b, i) => (
                            <div key={`${c.id}_${i}`} className="flex items-center gap-1.5 flex-wrap">
                              <select
                                value={b}
                                aria-label={`Franja de ${c.nombre}`}
                                onChange={(e) => actualizarTomaVistaPrevia(c.id, i, e.target.value, null)}
                                className="px-2 py-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-800 dark:text-slate-100"
                              >
                                {FRANJAS_EDITABLES.map(f => <option key={f.id} value={f.id}>{f.emoji} {f.label}</option>)}
                              </select>
                              <input
                                type="time"
                                value={c.horasSugeridas[i] || ''}
                                aria-label={`Hora de ${c.nombre}`}
                                onChange={(e) => actualizarTomaVistaPrevia(c.id, i, null, e.target.value)}
                                className="px-2 py-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] font-bold text-sky-700 dark:text-sky-300"
                              />
                            </div>
                          ))}
                        </div>
                        {c.indicacionToma && <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{c.indicacionToma}</p>}
                        {c.motivoOrden && <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.motivoOrden}</p>}
                      </div>
                    ))}
                  </div>

                  <PanelAlarmasNativas medicamentos={medicamentosParaCalendario} />
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex gap-2.5 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onCerrar}
            className="flex-1 min-h-12 h-auto py-2.5 rounded-2xl border border-slate-300 dark:border-slate-700 font-bold text-xs sm:text-sm text-slate-600 dark:text-slate-300"
          >
            Cerrar
          </button>
          {modo === 'importar' && vistaPrevia && (
            <button
              type="button"
              disabled={aplicando}
              onClick={handleAplicarPlan}
              className="flex-1 min-h-12 h-auto py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm shadow-md"
            >
              {aplicando ? 'Aplicando...' : `Aplicar (${vistaPrevia.coincidencias.length})`}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
