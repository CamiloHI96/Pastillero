import React, { useState, useMemo, useCallback, lazy, Suspense } from 'react';
import { Plus, Trash2, RotateCcw, Sparkles, BellRing } from 'lucide-react';
import {
  crearMedicamentoBD,
  actualizarMedicamentoBD,
  eliminarMedicamentoBD,
  sumarStockMedicamentoExistenteBD
} from '../db/repositorio';
import { actualizarStockMedicamento } from '../db/operaciones';
import { ordenarPorNombre, normalizarTexto } from '../utils/archivoUtils';
import { registrarLog, describirCambiosObjeto } from '../utils/logger';
import { useAvisoTemporal } from '../utils/uiHooks';
import { ConfirmDialog, SearchBarInput, AlertBanner } from './FeedbackUI';
import MedicamentoFormModal from './MedicamentoFormModal';
import { ModalDuplicado, ModalRecarga } from './MedicamentoModalesAux';
import TarjetaMedicamentoCatalogo from './TarjetaMedicamentoCatalogo';
import PanelAlarmasNativas from './PanelAlarmasNativas';

const PlanHorariosIAModal = lazy(() => import('./PlanHorariosIAModal'));

export default function MedicamentosView({ medicamentos = [], onRecargarDatos }) {
  const [modalAbierto, setModalAbierto] = useState(false);
  const [medicamentoEditando, setMedicamentoEditando] = useState(null);
  const [modalDuplicado, setModalDuplicado] = useState(null);
  const [modalRecarga, setModalRecarga] = useState(null);
  const [confirmAccion, setConfirmAccion] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [detallesAbiertos, setDetallesAbiertos] = useState({});
  const [modalPlanIA, setModalPlanIA] = useState(false);
  const [mostrarCalendario, setMostrarCalendario] = useState(false);
  const [avisoIA, mostrarAvisoIA] = useAvisoTemporal(4500);

  const { activos, activosFiltrados, archivadosFiltrados } = useMemo(() => {
    const termino = normalizarTexto(busqueda);
    const coincideBusqueda = (m) => {
      if (!termino) return true;
      return (
        normalizarTexto(m.nombre).includes(termino) ||
        normalizarTexto(m.proposito || '').includes(termino) ||
        normalizarTexto(m.dosis || '').includes(termino)
      );
    };
    const listaActivos = activosFilter(medicamentos, true);
    const listaArchivados = activosFilter(medicamentos, false);
    return {
      activos: listaActivos,
      activosFiltrados: ordenarPorNombre(listaActivos.filter(coincideBusqueda)),
      archivadosFiltrados: ordenarPorNombre(listaArchivados.filter(coincideBusqueda))
    };
  }, [medicamentos, busqueda]);

  const tieneHorariosOrganizados = useMemo(
    () => activos.some(m => Array.isArray(m.bloquesHorarios) && m.bloquesHorarios.length > 0),
    [activos]
  );

  function activosFilter(lista, estadoActivo) {
    return lista.filter(m => Boolean(m.activo) === estadoActivo);
  }

  const handleGuardarMedicamento = async (datosMedicamento, { pauta }) => {
    if (medicamentoEditando) {
      await actualizarMedicamentoBD(medicamentoEditando.id, datosMedicamento);
      const diff = describirCambiosObjeto(medicamentoEditando, datosMedicamento, {
        nombre: 'Nombre',
        dosis: 'Dosis',
        cantidadPorToma: 'Cant/toma',
        tipoFormato: 'Formato',
        tipoFrecuencia: 'Frecuencia',
        pauta: 'Pauta',
        stock: 'Stock',
        proposito: 'Uso',
        indicacionToma: 'Indicación',
        fechaFin: 'Fecha fin'
      });
      registrarLog(
        'FARMACO',
        'MEDICAMENTO_ACTUALIZADO',
        `${datosMedicamento.nombre}${diff ? ` · ${diff}` : ` (${datosMedicamento.cantidadPorToma || 1}/toma · ${pauta})`}`
      );
      setModalAbierto(false);
      onRecargarDatos();
      return;
    }

    const duplicado = medicamentos.find(m => m.activo && m.nombreNormalizado === datosMedicamento.nombreNormalizado);
    if (duplicado) {
      setModalDuplicado({ nuevoMedicamento: datosMedicamento, medicamentoExistente: duplicado });
      return;
    }

    await crearMedicamentoBD(datosMedicamento);

    registrarLog('FARMACO', 'MEDICAMENTO_CREADO', `${datosMedicamento.nombre} (${datosMedicamento.stock} un. · ${datosMedicamento.cantidadPorToma || 1}/toma)`);
    setModalAbierto(false);
    onRecargarDatos();
  };

  const handleSumarStockDuplicado = async () => {
    if (!modalDuplicado) return;
    const { medicamentoExistente, nuevoMedicamento } = modalDuplicado;
    await sumarStockMedicamentoExistenteBD(medicamentoExistente, nuevoMedicamento);
    setModalDuplicado(null);
    setModalAbierto(false);
    onRecargarDatos();
  };

  const handleCrearDuplicadoForzado = async () => {
    if (!modalDuplicado) return;
    await crearMedicamentoBD(modalDuplicado.nuevoMedicamento);
    setModalDuplicado(null);
    setModalAbierto(false);
    onRecargarDatos();
  };

  const handleReactivar = async (med) => {
    await actualizarMedicamentoBD(med.id, { activo: true });
    registrarLog('FARMACO', 'MEDICAMENTO_REACTIVADO', med.nombre);
    onRecargarDatos();
  };

  const handleGuardarRecarga = async (cantidad, modo = 'sumar') => {
    if (!modalRecarga) return;
    await actualizarStockMedicamento(modalRecarga, cantidad, modo);
    setModalRecarga(null);
    onRecargarDatos();
  };

  const ejecutarConfirmacion = async () => {
    if (!confirmAccion) return;
    const { tipo, med } = confirmAccion;
    setConfirmAccion(null);

    if (tipo === 'archivar') {
      await actualizarMedicamentoBD(med.id, { activo: false });
      registrarLog('FARMACO', 'MEDICAMENTO_ARCHIVADO', med.nombre);
    } else if (tipo === 'eliminar') {
      await eliminarMedicamentoBD(med.id);
      registrarLog('FARMACO', 'MEDICAMENTO_ELIMINADO', med.nombre);
    }
    onRecargarDatos();
  };

  const toggleDetalle = useCallback((medId) => {
    setDetallesAbiertos(prev => ({ ...prev, [medId]: !prev[medId] }));
  }, []);

  const handleEditarMed = useCallback((med) => {
    setMedicamentoEditando(med);
    setModalAbierto(true);
  }, []);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight break-words">
            Tus Medicamentos
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {activos.length} {activos.length === 1 ? 'tratamiento activo' : 'tratamientos activos'}
          </p>
        </div>

        <button
          onClick={() => { setMedicamentoEditando(null); setModalAbierto(true); }}
          className="h-11 sm:h-12 px-4 sm:px-5 bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-sky-600/25 flex items-center gap-1.5 transition shrink-0"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
          <span>Nuevo</span>
        </button>
      </div>

      {activos.length > 0 && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setModalPlanIA(true)}
            className="w-full py-2.5 px-3.5 rounded-2xl bg-gradient-to-r from-indigo-50 to-sky-50 dark:from-indigo-950/50 dark:to-sky-950/40 border border-indigo-200 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-between gap-2 hover:brightness-95 transition active:scale-[0.99]"
          >
            <span className="flex items-center gap-2 min-w-0 text-left">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="leading-snug">Organizar horarios por momentos del día (IA)</span>
            </span>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 shrink-0">
              Exportar / Importar
            </span>
          </button>

          {tieneHorariosOrganizados && (
            <button
              type="button"
              onClick={() => setMostrarCalendario(prev => !prev)}
              className="w-full py-2 px-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sky-700 dark:text-sky-300 font-bold text-xs flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <span className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Alarmas automáticas en este teléfono</span>
              </span>
              <span className="text-[10px] font-black uppercase">{mostrarCalendario ? 'Ocultar' : 'Abrir'}</span>
            </button>
          )}

          {mostrarCalendario && tieneHorariosOrganizados && (
            <PanelAlarmasNativas medicamentos={activos} />
          )}
        </div>
      )}

      <AlertBanner tipo={avisoIA?.tipo} mensaje={avisoIA?.mensaje} />

      {medicamentos.length > 0 && (
        <SearchBarInput
          value={busqueda}
          onChange={setBusqueda}
          placeholder="Buscar medicamento, dosis o uso..."
          ariaLabel="Buscar medicamento"
        />
      )}

      <div className="space-y-3">
        {activos.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 text-center border border-slate-300 dark:border-slate-700 shadow-sm space-y-3">
            <div className="w-14 h-14 bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-300 rounded-2xl flex items-center justify-center mx-auto text-2xl">
              💊
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No tienes medicamentos registrados
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Toca <strong>Nuevo</strong> para escribir el nombre, dosis y horario de tu tratamiento.
            </p>
          </div>
        ) : activosFiltrados.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 text-center border border-slate-300 dark:border-slate-700 text-sm text-slate-500">
            No se encontraron tratamientos activos que coincidan con "{busqueda}".
          </div>
        ) : (
          activosFiltrados.map(med => (
            <TarjetaMedicamentoCatalogo
              key={med.id}
              med={med}
              detalleVisible={Boolean(detallesAbiertos[med.id])}
              onToggleDetalle={toggleDetalle}
              onRecargar={setModalRecarga}
              onEditar={handleEditarMed}
              onConfirmarAccion={setConfirmAccion}
            />
          ))
        )}
      </div>

      {archivadosFiltrados.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
            Archivados / Finalizados ({archivadosFiltrados.length})
          </h3>
          {archivadosFiltrados.map(med => (
            <div key={med.id} className="bg-white/80 dark:bg-slate-800/40 rounded-2xl p-4 border border-slate-300 dark:border-slate-800 flex items-center justify-between gap-2 text-sm opacity-90">
              <div className="min-w-0">
                <span className="font-bold text-slate-800 dark:text-slate-200 block break-words">{med.nombre}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Historial de tomas preservado</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => handleReactivar(med)} title="Reactivar medicamento" aria-label={`Reactivar ${med.nombre}`} className="min-w-11 min-h-11 rounded-xl text-emerald-600 hover:bg-emerald-50 flex items-center justify-center">
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => setConfirmAccion({ tipo: 'eliminar', med })} title="Eliminar definitivamente" aria-label={`Eliminar ${med.nombre}`} className="min-w-11 min-h-11 rounded-xl text-red-500 hover:bg-red-50 flex items-center justify-center">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <MedicamentoFormModal
        isOpen={modalAbierto}
        medicamentoEditando={medicamentoEditando}
        onClose={() => setModalAbierto(false)}
        onGuardarMedicamento={handleGuardarMedicamento}
      />

      <ModalDuplicado
        modalDuplicado={modalDuplicado}
        onSumarStock={handleSumarStockDuplicado}
        onCrearSeparado={handleCrearDuplicadoForzado}
        onCerrar={() => setModalDuplicado(null)}
      />

      <ModalRecarga
        medicamento={modalRecarga}
        onRecargar={handleGuardarRecarga}
        onCerrar={() => setModalRecarga(null)}
      />

      <Suspense fallback={null}>
        <PlanHorariosIAModal
          abierto={modalPlanIA}
          medicamentosActivos={activos}
          onCerrar={() => setModalPlanIA(false)}
          onAplicado={async (totalActualizados) => {
            await onRecargarDatos();
            if (totalActualizados > 0) {
              mostrarAvisoIA('ok', `Horarios e indicaciones aplicados en ${totalActualizados} ${totalActualizados === 1 ? 'medicamento' : 'medicamentos'}.`);
            }
          }}
        />
      </Suspense>

      <ConfirmDialog
        abierto={Boolean(confirmAccion)}
        titulo={confirmAccion?.tipo === 'eliminar' ? 'Eliminar Medicamento' : 'Archivar Medicamento'}
        mensaje={
          confirmAccion?.tipo === 'eliminar'
            ? `¿Eliminar definitivamente "${confirmAccion?.med?.nombre}"? Esta acción borrará el registro por completo.`
            : `¿Archivar "${confirmAccion?.med?.nombre}"? Dejará de aparecer en tu plan diario pero conservará el historial.`
        }
        textoConfirmar={confirmAccion?.tipo === 'eliminar' ? 'Sí, eliminar' : 'Sí, archivar'}
        peligroso={confirmAccion?.tipo === 'eliminar'}
        onConfirmar={ejecutarConfirmacion}
        onCancelar={() => setConfirmAccion(null)}
      />
    </div>
  );
}
