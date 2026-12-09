import React, { useState, useEffect, useMemo } from 'react';
import { BellRing, Shield, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { esAndroidNativo, esPlataformaNativa } from '../platform/entorno';
import {
  resumirHorasAlarmas,
  esAlarmasNativasActivas,
  cambiarAlarmasNativasActivas,
  esAlarmasDiscretas,
  cambiarAlarmasDiscretas,
  sincronizarAlarmasNativas,
  consultarEstadoPermisoAlarmas,
  abrirAjusteAlarmasExactas
} from '../platform/alarmas';

/**
 * Panel nativo de alarmas locales programadas en el teléfono con modo discreto y permisos Android.
 */
export default function PanelAlarmasNativas({ medicamentos = [], compacto = false }) {
  const [activas, setActivas] = useState(() => esAlarmasNativasActivas());
  const [discreto, setDiscreto] = useState(() => esAlarmasDiscretas());
  const [estadoPermiso, setEstadoPermiso] = useState({ permiso: 'web', exacto: 'web' });
  const [sincronizando, setSincronizando] = useState(false);
  const [resultadoMsg, setResultadoMsg] = useState('');

  const resumenHoras = useMemo(() => resumirHorasAlarmas(medicamentos), [medicamentos]);
  const nativo = esPlataformaNativa();

  useEffect(() => {
    consultarEstadoPermisoAlarmas().then(setEstadoPermiso).catch(() => {});
  }, []);

  if (resumenHoras.length === 0) return null;

  const reprogramar = async (pedirPermiso = true) => {
    setSincronizando(true);
    try {
      const res = await sincronizarAlarmasNativas(medicamentos, { solicitarPermiso: pedirPermiso });
      setEstadoPermiso({ permiso: res.permiso, exacto: res.exacto });
      setResultadoMsg(
        nativo
          ? res.permiso === 'granted'
            ? `${res.programadas} alarma(s) programada(s) en este teléfono.`
            : 'Activa el permiso de notificaciones en los ajustes del teléfono.'
          : 'Vista previa web: en el APK se programarán automáticamente en Android.'
      );
    } finally {
      setSincronizando(false);
    }
  };

  const handleToggleActivas = async (valor) => {
    cambiarAlarmasNativasActivas(valor);
    setActivas(valor);
    await reprogramar(valor);
  };

  const handleToggleDiscreto = async (valor) => {
    cambiarAlarmasDiscretas(valor);
    setDiscreto(valor);
    if (activas) await reprogramar(false);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-black text-sky-900 dark:text-sky-200">
          <BellRing className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>Alarmas nativas en este teléfono</span>
        </div>
        <label className="inline-flex items-center gap-1.5 font-bold text-sky-800 dark:text-sky-200 cursor-pointer">
          <input
            type="checkbox"
            checked={activas}
            onChange={(e) => handleToggleActivas(e.target.checked)}
            className="w-4 h-4 accent-sky-600 rounded"
          />
          <span>{activas ? 'Activas' : 'Pausadas'}</span>
        </label>
      </div>

      {!compacto && (
        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
          Funcionan incluso con Pastillero cerrado y sin internet. Horas programadas actualmente:
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {resumenHoras.map((item) => (
          <span
            key={item.hhmm}
            className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-100 font-bold text-[11px]"
          >
            ⏰ {item.hora12}
          </span>
        ))}
      </div>

      <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          <Shield className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Modo discreto (no mostrar nombre del medicamento en pantalla bloqueada)</span>
        </span>
        <input
          type="checkbox"
          checked={discreto}
          onChange={(e) => handleToggleDiscreto(e.target.checked)}
          className="w-4 h-4 accent-sky-600 rounded shrink-0"
        />
      </label>

      {esAndroidNativo() && estadoPermiso.exacto !== 'granted' && activas && (
        <button
          type="button"
          onClick={() => abrirAjusteAlarmasExactas()}
          className="w-full py-2 px-3 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-bold text-[11px] flex items-center justify-center gap-1.5"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Permitir alarmas exactas en ajustes Android</span>
        </button>
      )}

      <button
        type="button"
        disabled={sincronizando}
        onClick={() => reprogramar(true)}
        className="w-full min-h-10 py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black flex items-center justify-center gap-1.5 transition active:scale-[0.99] disabled:opacity-60"
      >
        {resultadoMsg ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <RefreshCw className="w-4 h-4 shrink-0" />}
        <span>{sincronizando ? 'Programando...' : 'Sincronizar alarmas ahora'}</span>
      </button>

      {resultadoMsg && (
        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{resultadoMsg}</p>
      )}
    </div>
  );
}
