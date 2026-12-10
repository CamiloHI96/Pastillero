import React, { useState } from 'react';
import { RefreshCw, Download, CheckCircle2, Info, ExternalLink } from 'lucide-react';
import { APP_VERSION_ACTUAL, obtenerPlataformaActual } from '../../platform/entorno';
import {
  leerRepoGithubGuardado,
  guardarRepoGithub,
  verificarActualizacionGithub,
  abrirDescargaGithub,
  construirUrlReleasesGithub
} from '../../platform/actualizaciones';
import { registrarLog } from '../../utils/logger';
import { useAvisoTemporal } from '../../utils/uiHooks';
import { AlertBanner, SeccionDesplegable } from '../FeedbackUI';

/**
 * Sección 5 de Perfil: consulta segura de nuevas versiones (.apk / Releases) desde GitHub.
 */
export default function ActualizacionAppCard() {
  const [repo, setRepo] = useState(() => leerRepoGithubGuardado());
  const [consultando, setConsultando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [aviso, mostrarAviso, limpiarAviso] = useAvisoTemporal(5000);
  const plataforma = obtenerPlataformaActual();

  const handleBuscarActualizacion = async (e) => {
    e.preventDefault();
    limpiarAviso();
    setResultado(null);
    setConsultando(true);

    try {
      const repoLimpio = guardarRepoGithub(repo);
      setRepo(repoLimpio);
      const info = await verificarActualizacionGithub(repoLimpio);
      setResultado(info);
      registrarLog('SISTEMA', 'ACTUALIZACION_VERIFICADA', `${repoLimpio} -> v${info.versionRemota}`);
      if (!info.hayActualizacion) {
        mostrarAviso('ok', `Ya tienes la última versión instalada (v${APP_VERSION_ACTUAL}).`);
      }
    } catch (err) {
      mostrarAviso('error', err?.message || 'No se pudo comprobar actualizaciones en GitHub.');
    } finally {
      setConsultando(false);
    }
  };

  const handleAbrirEnlace = async (url) => {
    try {
      await abrirDescargaGithub(url);
    } catch (err) {
      mostrarAviso('error', err?.message || 'No se pudo abrir el enlace de GitHub.');
    }
  };

  return (
    <SeccionDesplegable
      titulo="5. Actualizaciones (GitHub)"
      subtitulo={`Versión instalada v${APP_VERSION_ACTUAL} · ${plataforma}`}
      icono={RefreshCw}
      iconBgClass="bg-cyan-100 dark:bg-cyan-900/50 text-cyan-700 dark:text-cyan-300"
    >
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
        <div>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">VERSIÓN ACTUAL</span>
          <span className="font-mono font-black text-slate-900 dark:text-white">v{APP_VERSION_ACTUAL}</span>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-200 font-black uppercase text-[10px]">
          {plataforma === 'web' ? 'Vista previa Web' : `Nativo ${plataforma}`}
        </span>
      </div>

      <div className="p-3 rounded-2xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900/60 flex items-start gap-2 text-[11px] text-cyan-950 dark:text-cyan-100 leading-relaxed">
        <Info className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
        <span>
          Consulta en solo lectura la última versión publicada en GitHub Releases. Nunca envía datos médicos, medicamentos ni PIN.
        </span>
      </div>

      <form onSubmit={handleBuscarActualizacion} className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 block">
            Repositorio GitHub (usuario/repositorio)
          </label>
          <input
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="CamiloHI96/Pastillero"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            className="w-full h-12 px-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <AlertBanner tipo={aviso?.tipo} mensaje={aviso?.mensaje} />

        {resultado?.hayActualizacion && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-black text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Nueva versión disponible: v{resultado.versionRemota}</span>
            </div>
            {resultado.notas && (
              <p className="text-[11px] text-emerald-900 dark:text-emerald-100 leading-relaxed">{resultado.notas}</p>
            )}
            {resultado.sha256 && (
              <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 break-all">
                SHA-256: {resultado.sha256}
              </p>
            )}
            <button
              type="button"
              onClick={() => handleAbrirEnlace(resultado.apkUrl)}
              className="w-full min-h-11 py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center gap-2 transition active:scale-[0.98]"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Descargar APK v{resultado.versionRemota}</span>
            </button>
            <p className="text-[10px] text-emerald-800 dark:text-emerald-200 leading-relaxed">
              Al instalar el nuevo APK, Android cerrará la sesión actual para actualizar manteniendo tus medicamentos e historial.
            </p>
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={consultando}
            className="flex-1 min-h-12 py-2.5 px-4 rounded-2xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-cyan-600/20 transition active:scale-[0.98]"
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${consultando ? 'animate-spin' : ''}`} />
            <span>{consultando ? 'Buscando...' : 'Buscar actualización'}</span>
          </button>

          {repo.includes('/') && (
            <button
              type="button"
              onClick={() => {
                try {
                  handleAbrirEnlace(construirUrlReleasesGithub(repo));
                } catch (err) {
                  mostrarAviso('error', err.message);
                }
              }}
              title="Abrir página Releases en GitHub"
              className="min-w-12 min-h-12 px-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>
    </SeccionDesplegable>
  );
}
