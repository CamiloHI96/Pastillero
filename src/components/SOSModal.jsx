import React from 'react';
import { 
  Phone, X, AlertTriangle, Droplet, User, Pill, 
  HeartPulse, MessageSquare, Siren
} from 'lucide-react';
import { calcularEdad, obtenerTextoFrecuencia } from '../utils/timeUtils';
import { obtenerIconoFormato } from '../utils/formatoUtils';
import { registrarLog } from '../utils/logger';
import { limpiarProposito } from '../utils/archivoUtils';
import { useModalDialog } from './FeedbackUI';

export default function SOSModal({ isOpen, onClose, paciente, medicamentosActivos = [], estaOnline = true }) {
  const dialogRef = useModalDialog(isOpen);

  if (!isOpen) return null;

  const nombreCompleto = paciente?.nombre || paciente?.apellido 
    ? `${paciente?.nombre || ''} ${paciente?.apellido || ''}`.trim()
    : 'No registrado';

  const edad = calcularEdad(paciente?.fechaNacimiento);
  const tipoSangre = paciente?.tipoSangre || 'No especificado';
  const alergias = paciente?.alergias || 'Ninguna registrada';
  const telefonoBruto = paciente?.contactoEmergenciaTelefono || '';
  const telefonoLimpio = telefonoBruto.replace(/[^\d+]/g, '');
  const tieneContacto = Boolean(telefonoLimpio);

  // Mensaje estructurado para WhatsApp y Copiar al Portapapeles
  const listaMedsTexto = medicamentosActivos.length > 0
    ? medicamentosActivos.map(m => {
        const uso = limpiarProposito(m.proposito);
        return `• ${m.nombre} (${m.dosis || '1 toma'})${uso ? ` - ${uso}` : ''}`;
      }).join('\n')
    : 'Ninguno registrado actualmente.';

  const textoResumenEmergencia = 
`🚨 EMERGENCIA MÉDICA - FICHA SOS PASTILLERO 🚨
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
👤 Paciente: ${nombreCompleto} (${edad})
🩸 Tipo de Sangre: ${tipoSangre}
⚠️ Alergias Críticas: ${alergias}

💊 Medicación Activa Actual:
${listaMedsTexto}

📞 Contacto de Emergencia: ${paciente?.contactoEmergenciaNombre || 'Familiar'} (${telefonoBruto || 'Sin teléfono'})
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Generado localmente por Pastillero (100% Offline y Privado).`;

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      onClick={(e) => { if (e.target === dialogRef.current) onClose(); }}
      aria-label="Ficha Médica de Emergencia SOS"
      className="m-0 sm:m-auto w-full sm:w-[calc(100%-2rem)] max-w-none sm:max-w-lg h-[100dvh] sm:h-auto max-h-none sm:max-h-[90dvh] bg-white dark:bg-slate-900 rounded-none sm:rounded-3xl shadow-2xl border-0 border-t-4 sm:border-4 border-red-500 p-0 overflow-hidden backdrop:bg-slate-950/80 backdrop:backdrop-blur-md"
    >
      <div className="flex flex-col h-full sm:max-h-[90dvh]">
        
        {/* Cabecera Roja de Emergencia */}
        <div className="bg-red-600 text-white px-4 py-3.5 sm:px-5 sm:py-4 pt-[max(0.875rem,env(safe-area-inset-top))] flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center text-white flex-shrink-0">
              <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 animate-bounce" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black tracking-wide uppercase leading-tight truncate">
                Ficha de Emergencia SOS
              </h2>
              <p className="text-[11px] sm:text-xs text-red-100 font-medium leading-snug">
                Información médica para paramédicos y socorro
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition active:scale-95 flex-shrink-0"
            aria-label="Cerrar Ficha de Emergencia"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>

        {/* Contenido en Letra Gigante y Alta Visibilidad */}
        <div className="p-3.5 sm:p-5 overflow-y-auto no-scrollbar space-y-3.5 sm:space-y-4 flex-1">
          
          {/* Identificación del Paciente */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-300 dark:border-slate-700">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase mb-1">
              <User className="w-4 h-4 text-sky-500" />
              <span>Paciente</span>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white leading-tight">
              {nombreCompleto}
            </div>
            <div className="text-sm font-semibold text-slate-600 dark:text-slate-300 mt-1">
              Edad: <span className="text-sky-600 dark:text-sky-400 font-bold">{edad}</span>
            </div>
          </div>

          {/* Bloque Grupo Sanguíneo y Alergias */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Tipo de Sangre */}
            <div className="bg-rose-50 dark:bg-rose-950/40 p-4 rounded-2xl border-2 border-rose-300 dark:border-rose-900 flex flex-col justify-center">
              <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 text-xs font-bold uppercase mb-1">
                <Droplet className="w-4 h-4 fill-rose-500 text-rose-500" />
                <span>Tipo de Sangre</span>
              </div>
              <div className="text-3xl font-black text-rose-600 dark:text-rose-400">
                {tipoSangre}
              </div>
            </div>

            {/* Alergias Críticas */}
            <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-2xl border-2 border-amber-300 dark:border-amber-900">
              <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-400 text-xs font-bold uppercase mb-1">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Alergias Críticas</span>
              </div>
              <div className="text-base font-bold text-amber-900 dark:text-amber-200 break-words">
                {alergias}
              </div>
            </div>
          </div>

          {/* Medicación Activa Actual con Tarjetas Informativas */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 sm:p-4 rounded-2xl border border-slate-300 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-1 pb-1">
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase">
                <Pill className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <span>Medicación Activa ({medicamentosActivos.length})</span>
              </div>
              <span className="text-[10px] text-slate-400 font-semibold">Para personal médico</span>
            </div>

            {medicamentosActivos.length === 0 ? (
              <p className="text-sm text-slate-500 italic">No hay medicamentos activos registrados actualmente.</p>
            ) : (
              <div className="space-y-2.5">
                {medicamentosActivos.map((med) => (
                    <div 
                      key={med.id} 
                      className="p-3.5 rounded-2xl border text-sm transition bg-white dark:bg-slate-700/60 border-slate-300 dark:border-slate-600"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          {obtenerIconoFormato(med.tipoFormato, 'w-4 h-4 mt-0.5')}
                          <span className="font-extrabold text-base text-slate-900 dark:text-white leading-tight break-words min-w-0">
                            {med.nombre}
                          </span>
                        </div>
                      </div>

                      {/* Propósito clínico */}
                      {med.proposito && (
                        <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 mt-1 flex items-center gap-1">
                          <HeartPulse className="w-3.5 h-3.5 flex-shrink-0 text-sky-500" />
                          <span>{med.proposito}</span>
                        </p>
                      )}

                      {/* Dosis, formato y frecuencia */}
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 mt-1.5 flex-wrap">
                        <span className="font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                          Dosis: {med.dosis || '1 toma'}
                        </span>
                        <span>·</span>
                        <span>{obtenerTextoFrecuencia(med)}</span>
                      </div>
                    </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* PIE FIJO (STICKY): Llamada Directa, WhatsApp SOS y Cierre */}
        <div className="p-3.5 sm:p-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-slate-100 dark:bg-slate-800/90 border-t border-slate-300 dark:border-slate-700 flex-shrink-0 space-y-2">
          
          {tieneContacto ? (
            <div className="space-y-2">
              {/* Botón Principal: Llamada Telefónica */}
              <a
                href={`tel:${telefonoLimpio}`}
                onClick={() => registrarLog('SOS', 'LLAMADA_CONTACTO_SOS', `Contacto: ${paciente.contactoEmergenciaNombre || 'Emergencia'}`)}
                className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-black text-lg py-3 px-4 rounded-2xl shadow-xl shadow-emerald-600/30 transition-all border border-emerald-400/30"
              >
                <Phone className="w-5 h-5 fill-white animate-pulse flex-shrink-0" />
                <div className="text-left leading-tight">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-emerald-100">
                    Llamar a Contacto ({paciente.contactoEmergenciaNombre || 'Emergencia'})
                  </div>
                  <div className="text-base sm:text-lg font-bold tracking-tight">
                    {paciente.contactoEmergenciaTelefono}
                  </div>
                </div>
              </a>

              {/* Botones Secundarios: WhatsApp SOS y Llamar Urgencias */}
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                {estaOnline ? (
                  <a
                    href={`https://wa.me/${telefonoLimpio.replace('+', '')}?text=${encodeURIComponent(textoResumenEmergencia)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => registrarLog('SOS', 'WHATSAPP_SOS_ENVIADO', 'Ficha SOS compartida vía WhatsApp')}
                    className="flex items-center justify-center gap-1.5 min-h-[44px] h-auto py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs text-center leading-tight transition active:scale-95 shadow-sm"
                  >
                    <MessageSquare className="w-4 h-4 fill-white shrink-0" />
                    <span>WhatsApp SOS</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="WhatsApp requiere conexión a internet"
                    className="flex items-center justify-center gap-1.5 min-h-[44px] h-auto py-2.5 px-3 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 font-bold text-xs text-center leading-tight cursor-not-allowed opacity-75"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span>WhatsApp (sin red)</span>
                  </button>
                )}

                <a
                  href="tel:123"
                  onClick={() => registrarLog('SOS', 'LLAMADA_URGENCIAS', 'Marcado 123 / 911 desde Ficha SOS')}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] h-auto py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs text-center leading-tight transition active:scale-95 shadow-sm"
                >
                  <Siren className="w-4 h-4 animate-pulse shrink-0" />
                  <span>Urgencias 123 / 911</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <a
                href="tel:123"
                onClick={() => registrarLog('SOS', 'LLAMADA_URGENCIAS', 'Marcado 123 / 911 sin contacto familiar')}
                className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-2xl text-sm transition"
              >
                <Siren className="w-4 h-4" />
                <span>Llamar a Emergencias Médicas (123 / 911)</span>
              </a>
              <div className="p-2.5 bg-slate-200/60 dark:bg-slate-700/60 rounded-xl text-center text-xs text-slate-600 dark:text-slate-300">
                Sin familiar de emergencia configurado. Puedes añadirlo en la pestaña <strong>Perfil</strong>.
              </div>
            </div>
          )}

          <button
            onClick={onClose}
            className="w-full py-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 font-bold rounded-xl text-sm transition"
          >
            Cerrar Ficha
          </button>
        </div>
      </div>
    </dialog>
  );
}
