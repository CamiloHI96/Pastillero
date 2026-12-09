import React, { useState, useEffect, useRef } from 'react';
import { User, Phone, AlertTriangle, Check } from 'lucide-react';
import { guardarPacienteBD } from '../../db/repositorio';
import { tienePinConfigurado } from '../../utils/seguridadCrypto';
import { registrarLog, describirCambiosObjeto } from '../../utils/logger';
import { useAvisoTemporal } from '../../utils/uiHooks';
import { AlertBanner, SeccionDesplegable } from '../FeedbackUI';

/**
 * Tarjeta modular de datos del paciente y contacto de emergencia (sección 2 de Perfil).
 */
export default function DatosPacienteCard({ paciente, onRecargarDatos }) {
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [tipoSangre, setTipoSangre] = useState('O+');
  const [alergias, setAlergias] = useState('');
  const [contactoNombre, setContactoNombre] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');
  const [avisoPerfil, mostrarAvisoPerfil] = useAvisoTemporal(3500);
  const [guardadoReciente, setGuardadoReciente] = useState(false);
  const timerGuardadoRef = useRef(null);

  useEffect(() => () => {
    if (timerGuardadoRef.current) clearTimeout(timerGuardadoRef.current);
  }, []);

  useEffect(() => {
    if (!paciente) return;
    setNombre(paciente.nombre || '');
    setApellido(paciente.apellido || '');
    setFechaNacimiento(paciente.fechaNacimiento || '');
    setTipoSangre(paciente.tipoSangre || 'O+');
    setAlergias(paciente.alergias || '');
    setContactoNombre(paciente.contactoEmergenciaNombre || '');
    setContactoTelefono(paciente.contactoEmergenciaTelefono || '');
  }, [paciente]);

  const handleGuardarPerfil = async (e) => {
    e.preventDefault();
    const nuevoPaciente = {
      id: 1,
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      fechaNacimiento,
      tipoSangre,
      alergias: alergias.trim(),
      contactoEmergenciaNombre: contactoNombre.trim(),
      contactoEmergenciaTelefono: contactoTelefono.trim(),
      proteccionPin: Boolean(paciente?.proteccionPin || tienePinConfigurado())
    };
    try {
      await guardarPacienteBD(nuevoPaciente);

      const detalleCambios = describirCambiosObjeto(paciente || {}, nuevoPaciente, {
        nombre: 'Nombre',
        apellido: 'Apellidos',
        fechaNacimiento: 'Fecha nacimiento',
        tipoSangre: 'Tipo sangre',
        alergias: 'Alergias',
        contactoEmergenciaNombre: 'Contacto auxilio',
        contactoEmergenciaTelefono: 'Tel. auxilio'
      });

      registrarLog(
        'SEGURIDAD',
        paciente ? 'PERFIL_ACTUALIZADO' : 'PERFIL_CREADO',
        detalleCambios || `${nuevoPaciente.nombre} ${nuevoPaciente.apellido} (sin cambios)`
      );
      mostrarAvisoPerfil('ok', 'Ficha médica guardada correctamente.');
      setGuardadoReciente(true);
      if (timerGuardadoRef.current) clearTimeout(timerGuardadoRef.current);
      timerGuardadoRef.current = setTimeout(() => setGuardadoReciente(false), 2500);
      onRecargarDatos();
    } catch (err) {
      console.error('[Pastillero] Error al guardar perfil:', err);
      mostrarAvisoPerfil('error', 'No se pudo guardar la ficha médica.');
    }
  };

  const resumenPaciente = nombre.trim()
    ? `${nombre.trim()} ${apellido.trim()}`.trim()
    : 'Información para tu ficha médica';

  return (
    <SeccionDesplegable
      titulo="2. Datos del Paciente"
      subtitulo={resumenPaciente}
      icono={User}
      iconBgClass="bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400"
    >
      <form onSubmit={handleGuardarPerfil} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Nombre *</label>
            <input type="text" required placeholder="Ej: Juan" value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full h-12 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium text-base outline-none focus:ring-2 focus:ring-sky-500" />
          </div>
          <div className="space-y-1">
            <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Apellidos</label>
            <input type="text" placeholder="Ej: Gómez Pérez" value={apellido} onChange={(e) => setApellido(e.target.value)} className="w-full h-12 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium text-base outline-none focus:ring-2 focus:ring-sky-500" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Fecha de Nacimiento</label>
            <input type="date" value={fechaNacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} className="w-full h-12 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium text-base outline-none focus:ring-2 focus:ring-sky-500" />
          </div>
          <div className="space-y-1">
            <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Tipo de Sangre</label>
            <select value={tipoSangre} onChange={(e) => setTipoSangre(e.target.value)} className="w-full h-12 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold text-base outline-none focus:ring-2 focus:ring-sky-500">
              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Alergias Críticas Conocidas</span>
          </label>
          <input type="text" placeholder="Ej: Penicilina, AINEs, Yodo (o 'Ninguna')" value={alergias} onChange={(e) => setAlergias(e.target.value)} className="w-full h-12 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium text-base outline-none focus:ring-2 focus:ring-sky-500" />
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 space-y-3">
          <span className="text-xs sm:text-sm font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Phone className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Contacto de Auxilio / Familiar</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Nombre del Contacto</label>
              <input type="text" placeholder="Ej: María (Esposa)" value={contactoNombre} onChange={(e) => setContactoNombre(e.target.value)} className="w-full h-12 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium text-base outline-none focus:ring-2 focus:ring-sky-500" />
            </div>
            <div className="space-y-1">
              <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Teléfono Directo</label>
              <input type="tel" placeholder="Ej: 300 123 4567" value={contactoTelefono} onChange={(e) => setContactoTelefono(e.target.value)} className="w-full h-12 sm:h-14 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium text-base outline-none focus:ring-2 focus:ring-sky-500" />
            </div>
          </div>
        </div>

        <AlertBanner tipo={avisoPerfil?.tipo} mensaje={avisoPerfil?.mensaje} />

        <button
          type="submit"
          className={`w-full min-h-14 h-auto py-3 px-4 font-black rounded-2xl text-base shadow-md transition flex items-center justify-center gap-2 active:scale-[0.98] ${
            guardadoReciente
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/25'
              : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sky-600/25'
          }`}
        >
          {guardadoReciente && <Check className="w-5 h-5 shrink-0" />}
          <span>{guardadoReciente ? '¡Datos Guardados!' : 'Guardar Datos del Paciente'}</span>
        </button>
      </form>
    </SeccionDesplegable>
  );
}
