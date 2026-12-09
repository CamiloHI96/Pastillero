import React, { useState, useEffect } from 'react';
import { AlertTriangle, Sun, Moon, Monitor, Siren } from 'lucide-react';
import { solicitarAlmacenamientoPersistente } from '../db/repositorio';
import { SeccionDesplegable } from './FeedbackUI';
import AccesibilidadCard from './perfil/AccesibilidadCard';
import DatosPacienteCard from './perfil/DatosPacienteCard';
import SeguridadPinCard from './perfil/SeguridadPinCard';
import BackupCard from './perfil/BackupCard';
import BorrarDatosCard from './perfil/BorrarDatosCard';
import ActualizacionAppCard from './perfil/ActualizacionAppCard';
import LogsDiagnosticoCard from './perfil/LogsDiagnosticoCard';

export default function PerfilView({
  paciente,
  medicamentosCount = 0,
  onRecargarDatos,
  onBloquearApp,
  onAbrirSOS,
  temaActual = 'auto',
  onCambiarTema,
  accesibilidad,
  onCambiarAccesibilidad,
  onRestablecerApp
}) {
  const [persistente, setPersistente] = useState(false);

  useEffect(() => {
    solicitarAlmacenamientoPersistente().then(setPersistente);
  }, []);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
            Perfil & Configuración
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Emergencias, datos, seguridad y copias
          </p>
        </div>

        <div className="flex items-center gap-0.5 bg-white dark:bg-slate-800 p-1 rounded-2xl border border-slate-300 dark:border-slate-700 shadow-sm shrink-0">
          {[
            { id: 'light', icon: Sun, label: 'Claro' },
            { id: 'dark', icon: Moon, label: 'Oscuro' },
            { id: 'auto', icon: Monitor, label: 'Auto' }
          ].map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onCambiarTema && onCambiarTema(t.id)}
                className={`p-2 rounded-xl transition ${
                  temaActual === t.id ? 'bg-sky-600 text-white shadow' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title={`Tema ${t.label}`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Accesibilidad Visual Global */}
      <AccesibilidadCard
        preferencias={accesibilidad}
        onCambiarPreferencia={onCambiarAccesibilidad}
      />

      {/* 1. MODO EMERGENCIA MÉDICA */}
      <SeccionDesplegable
        titulo="1. Modo Emergencia Médica"
        subtitulo="Disponible 24/7 sin contraseña"
        icono={Siren}
        iconBgClass="bg-white/20 text-white"
        variante="sos"
      >
        <p className="text-xs sm:text-sm text-red-50/90 leading-relaxed bg-black/10 rounded-2xl p-3.5 border border-white/10">
          Acceso rápido para paramédicos con tipo de sangre, alergias críticas, medicación activa y llamada directa a tu contacto de auxilio.
        </p>

        <button
          type="button"
          onClick={onAbrirSOS}
          className="w-full min-h-14 h-auto py-3 px-4 bg-white hover:bg-red-50 active:scale-[0.98] text-red-700 font-black rounded-2xl text-sm sm:text-base shadow-md transition flex items-center justify-center gap-2"
        >
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
          <span>Ver Ficha de Emergencia SOS</span>
        </button>
      </SeccionDesplegable>

      <DatosPacienteCard paciente={paciente} onRecargarDatos={onRecargarDatos} />
      <SeguridadPinCard onBloquearApp={onBloquearApp} />
      <BackupCard persistente={persistente} medicamentosCount={medicamentosCount} onRecargarDatos={onRecargarDatos} />
      <BorrarDatosCard onRestablecerApp={onRestablecerApp} />
      <ActualizacionAppCard />
      <LogsDiagnosticoCard />
    </div>
  );
}
