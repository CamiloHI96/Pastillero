import React, { useState, useEffect } from 'react';
import { HeartPulse, User, Phone, Lock, ShieldCheck, Fingerprint, Eye, EyeOff, Upload, ArrowRight, ArrowLeft, UserPlus } from 'lucide-react';
import { guardarPacienteBD } from '../db/repositorio';
import { restaurarDatosBackup, sincronizarMarcaPinEnBD } from '../db/operaciones';
import { esBiometriaDisponible, registrarBiometria } from '../utils/biometria';
import { guardarPinSeguro, tienePinConfigurado, validarFormatoPin } from '../utils/seguridadCrypto';
import { registrarLog } from '../utils/logger';
import { registrarBackHandler } from '../utils/backNavigation';
import { useAvisoTemporal, useImportadorBackup } from '../utils/uiHooks';
import { AlertBanner, PromptClaveBackupDialog } from './FeedbackUI';

export default function RegistroInicial({ onRegistroCompletado, onOmitirRegistro }) {
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [tipoSangre, setTipoSangre] = useState('O+');
  const [alergias, setAlergias] = useState('');
  const [contactoNombre, setContactoNombre] = useState('');
  const [contactoTelefono, setContactoTelefono] = useState('');

  const [pin, setPin] = useState('');
  const [pinConfirmar, setPinConfirmar] = useState('');
  const [mostrarPin, setMostrarPin] = useState(false);
  const [soportaHuella, setSoportaHuella] = useState(false);
  const [deseaHuella, setDeseaHuella] = useState(false);
  const [aviso, mostrarAviso, limpiarAviso] = useAvisoTemporal(0);
  const [vista, setVista] = useState('menu');
  const [pedirPinPostRestore, setPedirPinPostRestore] = useState(false);

  useEffect(() => {
    esBiometriaDisponible().then(setSoportaHuella);
  }, []);

  const handleRegistro = async (e) => {
    e.preventDefault();
    limpiarAviso();

    try {
      const pinLimpio = validarFormatoPin(pin, 'El PIN debe ser de exactamente 4 números.');
      if (pinLimpio !== pinConfirmar) {
        mostrarAviso('error', 'Los dos PIN ingresados no coinciden. Por favor verifícalos.');
        return;
      }

      await guardarPacienteBD({
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        fechaNacimiento,
        tipoSangre,
        alergias: alergias.trim() || 'Ninguna registrada',
        contactoEmergenciaNombre: contactoNombre.trim(),
        contactoEmergenciaTelefono: contactoTelefono.trim(),
        proteccionPin: true
      });

      await guardarPinSeguro(pinLimpio);
      sessionStorage.setItem('pastillero_sesion_activa', 'true');

      if (deseaHuella && soportaHuella) {
        await registrarBiometria(nombre.trim() || 'Paciente');
      }

      registrarLog(
        'SEGURIDAD',
        'PERFIL_INICIAL_CREADO',
        `${nombre.trim()} ${apellido.trim()} · PIN configurado · Huella: ${deseaHuella && soportaHuella ? 'Sí' : 'No'}`
      );
      onRegistroCompletado();
    } catch (error) {
      console.error('[Pastillero Registro Error]:', error);
      mostrarAviso('error', error?.message || 'Error al guardar el registro. Inténtalo de nuevo.');
    }
  };

  const aplicarDatosRestaurados = async (datos) => {
    await restaurarDatosBackup(datos, { notificarSync: false });
    if (!tienePinConfigurado()) {
      await sincronizarMarcaPinEnBD(false);
      setPin('');
      setPinConfirmar('');
      setPedirPinPostRestore(true);
      mostrarAviso('ok', 'Copia restaurada. Elige si deseas crear un PIN de 4 dígitos o entrar sin PIN.');
    } else {
      sessionStorage.setItem('pastillero_sesion_activa', 'true');
      onRegistroCompletado();
    }
  };

  const {
    archivoCifradoPendiente,
    errorClaveImport,
    seleccionarArchivo,
    descifrarArchivo,
    cancelarDescifrado
  } = useImportadorBackup({
    onDatosListos: aplicarDatosRestaurados,
    onError: (err) => mostrarAviso('error', `No se pudo restaurar la copia: ${err.message}`)
  });

  useEffect(() => {
    return registrarBackHandler(() => {
      if (archivoCifradoPendiente) {
        cancelarDescifrado();
        return true;
      }
      if (pedirPinPostRestore) {
        setPedirPinPostRestore(false);
        setVista('menu');
        limpiarAviso();
        return true;
      }
      if (vista === 'registrar') {
        setVista('menu');
        limpiarAviso();
        return true;
      }
      return false;
    });
  }, [archivoCifradoPendiente, pedirPinPostRestore, vista, cancelarDescifrado, limpiarAviso]);

  const handleImportarBackupInicial = async (e) => {
    await seleccionarArchivo(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleGuardarPinPostRestore = async (e) => {
    e.preventDefault();
    try {
      const pinLimpio = validarFormatoPin(pin, 'El PIN debe ser de exactamente 4 números.');
      if (pinConfirmar && pinLimpio !== pinConfirmar) {
        mostrarAviso('error', 'Los dos PIN ingresados no coinciden.');
        return;
      }
      await guardarPinSeguro(pinLimpio);
      await sincronizarMarcaPinEnBD(true);
      sessionStorage.setItem('pastillero_sesion_activa', 'true');
      if (deseaHuella && soportaHuella) {
        await registrarBiometria('Paciente');
      }
      registrarLog('SEGURIDAD', 'PIN_CREADO_POST_RESTORE', 'PIN configurado tras restaurar copia');
      onRegistroCompletado();
    } catch (error) {
      mostrarAviso('error', error?.message || 'No se pudo configurar el PIN.');
    }
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center p-3 sm:p-4 py-6 sm:py-8 animate-in fade-in duration-300">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 shadow-2xl border border-slate-300 dark:border-slate-800 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-3xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white mx-auto shadow-xl shadow-sky-500/20">
            <HeartPulse className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Bienvenido a Pastillero
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {pedirPinPostRestore
              ? 'Tus datos ya fueron importados. Configura ahora un PIN para proteger tu celular.'
              : vista === 'menu'
                ? 'Tu pastillero privado y 100% offline. Elige cómo quieres empezar en este dispositivo:'
                : 'Completa tus datos de emergencia y crea un PIN de 4 dígitos para proteger tu información.'}
          </p>
        </div>

        <AlertBanner tipo={aviso?.tipo} mensaje={aviso?.mensaje} />

        {pedirPinPostRestore ? (
          <form onSubmit={handleGuardarPinPostRestore} className="space-y-4">
            <div className="space-y-2 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-300 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-sky-500" />
                  PIN de 4 Dígitos
                </span>
                <button type="button" onClick={() => setMostrarPin(!mostrarPin)} className="text-slate-400 p-1">
                  {mostrarPin ? <EyeOff className="w-4 h-4 text-sky-500" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type={mostrarPin ? 'text' : 'password'}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="PIN (4 dígitos)"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full h-12 text-center text-lg font-black rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tracking-widest outline-none"
                />
                <input
                  type={mostrarPin ? 'text' : 'password'}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="Confirmar PIN"
                  value={pinConfirmar}
                  onChange={(e) => setPinConfirmar(e.target.value.replace(/\D/g, ''))}
                  className="w-full h-12 text-center text-lg font-black rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tracking-widest outline-none"
                />
              </div>
              {soportaHuella && (
                <label className="flex items-center gap-2 pt-1 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={deseaHuella} onChange={(e) => setDeseaHuella(e.target.checked)} className="w-4 h-4 accent-sky-600 rounded" />
                  <Fingerprint className="w-4 h-4 text-sky-500" />
                  <span>Habilitar desbloqueo con Huella / FaceID</span>
                </label>
              )}
            </div>
            <button type="submit" className="w-full h-14 bg-sky-600 hover:bg-sky-700 text-white font-black rounded-2xl text-base shadow-lg">
              Guardar PIN y Entrar
            </button>
            <button
              type="button"
              onClick={async () => {
                await sincronizarMarcaPinEnBD(false);
                sessionStorage.setItem('pastillero_sesion_activa', 'true');
                registrarLog('SEGURIDAD', 'RESTORE_SIN_PIN', 'Continuó tras restaurar sin definir PIN');
                onRegistroCompletado();
              }}
              className="w-full py-2.5 text-xs font-bold text-slate-500"
            >
              Continuar sin PIN por ahora
            </button>
          </form>
        ) : vista === 'menu' ? (
          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => {
                limpiarAviso();
                setVista('registrar');
              }}
              className="w-full min-h-[3.5rem] px-4 py-3 bg-sky-600 hover:bg-sky-700 active:scale-[0.98] text-white font-black rounded-2xl shadow-lg shadow-sky-600/25 text-sm transition flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-3 text-left">
                <UserPlus className="w-5 h-5 flex-shrink-0" />
                <span>
                  <span className="block">Crear mi perfil y PIN</span>
                  <span className="block text-[11px] font-medium text-sky-100">Guarda tus datos SOS y protege la app</span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 flex-shrink-0" />
            </button>

            <label className="w-full min-h-[3.25rem] px-4 py-3 rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 hover:bg-sky-100 dark:hover:bg-sky-950/50 text-sky-800 dark:text-sky-200 font-bold text-sm flex items-center justify-between gap-3 cursor-pointer transition active:scale-[0.98]">
              <span className="flex items-center gap-3 text-left">
                <Upload className="w-5 h-5 flex-shrink-0 text-sky-600 dark:text-sky-400" />
                <span>
                  <span className="block">Importar copia (.json)</span>
                  <span className="block text-[11px] font-medium text-sky-600 dark:text-sky-400">Restaura perfil, medicinas e historial</span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 flex-shrink-0" />
              <input type="file" accept=".json" onChange={handleImportarBackupInicial} className="hidden" />
            </label>

            {onOmitirRegistro && (
              <button
                type="button"
                onClick={onOmitirRegistro}
                className="w-full min-h-[3.25rem] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm flex items-center justify-between gap-3 transition active:scale-[0.98]"
              >
                <span className="flex items-center gap-3 text-left">
                  <HeartPulse className="w-5 h-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    <span className="block">Probar en modo invitado</span>
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Explora primero sin crear cuenta ni PIN</span>
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 flex-shrink-0" />
              </button>
            )}
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                limpiarAviso();
                setVista('menu');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300 hover:underline py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver a opciones de inicio</span>
            </button>

            <form onSubmit={handleRegistro} className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 pb-1 border-b border-slate-200 dark:border-slate-800">
                  <User className="w-4 h-4 text-sky-500" />
                  <span>Datos Personales</span>
                </div>
                <input type="text" required placeholder="Nombre *" value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium text-sm outline-none focus:ring-2 focus:ring-sky-500" />
                <input type="text" required placeholder="Apellido *" value={apellido} onChange={(e) => setApellido(e.target.value)} className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium text-sm outline-none focus:ring-2 focus:ring-sky-500" />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input type="date" value={fechaNacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} className="w-full h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium text-xs outline-none" />
                  <select value={tipoSangre} onChange={(e) => setTipoSangre(e.target.value)} className="w-full h-12 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-xs outline-none">
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                <input type="text" placeholder="Alergias conocidas (opcional)" value={alergias} onChange={(e) => setAlergias(e.target.value)} className="w-full h-12 px-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/30 dark:bg-rose-950/20 text-xs font-medium outline-none" />
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 pb-1 border-b border-slate-200 dark:border-slate-800">
                  <Phone className="w-4 h-4 text-emerald-500" />
                  <span>Contacto de Emergencia (SOS)</span>
                </div>
                <input type="text" required placeholder="Nombre del contacto *" value={contactoNombre} onChange={(e) => setContactoNombre(e.target.value)} className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium text-sm outline-none" />
                <input type="tel" required placeholder="Teléfono de emergencia *" value={contactoTelefono} onChange={(e) => setContactoTelefono(e.target.value)} className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium text-sm outline-none" />
              </div>

              <div className="space-y-3 pt-2 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-300 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <Lock className="w-4 h-4 text-sky-500" />
                    <span>PIN de Seguridad (4 Dígitos)</span>
                  </div>
                  <button type="button" onClick={() => setMostrarPin(!mostrarPin)} className="text-slate-400 p-1">
                    {mostrarPin ? <EyeOff className="w-4 h-4 text-sky-500" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input type={mostrarPin ? 'text' : 'password'} maxLength={4} pattern="[0-9]{4}" inputMode="numeric" required placeholder="Crea tu PIN *" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} className="w-full h-12 text-center text-lg font-black rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tracking-widest outline-none" />
                  <input type={mostrarPin ? 'text' : 'password'} maxLength={4} pattern="[0-9]{4}" inputMode="numeric" required placeholder="Confirma PIN *" value={pinConfirmar} onChange={(e) => setPinConfirmar(e.target.value.replace(/\D/g, ''))} className="w-full h-12 text-center text-lg font-black rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tracking-widest outline-none" />
                </div>

                {soportaHuella && (
                  <label className="flex items-center gap-2 pt-1 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={deseaHuella} onChange={(e) => setDeseaHuella(e.target.checked)} className="w-4 h-4 accent-sky-600 rounded" />
                    <Fingerprint className="w-4 h-4 text-sky-500" />
                    <span>Habilitar desbloqueo con Huella / FaceID</span>
                  </label>
                )}
              </div>

              <button type="submit" className="w-full h-14 bg-sky-600 hover:bg-sky-700 active:scale-[0.98] text-white font-black rounded-2xl shadow-lg shadow-sky-600/30 text-base transition flex items-center justify-center gap-2">
                <ShieldCheck className="w-5 h-5" />
                <span>Crear Perfil y PIN</span>
              </button>
            </form>
          </>
        )}
      </div>

      <PromptClaveBackupDialog
        abierto={Boolean(archivoCifradoPendiente)}
        error={errorClaveImport}
        onDescifrar={descifrarArchivo}
        onCancelar={cancelarDescifrado}
      />
    </div>
  );
}
