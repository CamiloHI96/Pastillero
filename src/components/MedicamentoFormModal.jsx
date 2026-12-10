import React, { useState, useEffect } from 'react';
import { X, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { normalizarTexto } from '../utils/archivoUtils';
import {
  obtenerTextoFrecuencia,
  calcularFechaFinLocal,
  formatearFechaLocalISO,
  pautaDesdeFrecuenciaHoras,
  horasDesdePauta
} from '../utils/timeUtils';
import { FORMATO_META } from '../utils/formatoUtils';
import { limpiarProposito } from '../utils/archivoUtils';
import { ajustarHorasSegunPauta, franjaDesdeHoraHHMM, obtenerHorasPorDefecto } from '../utils/horariosPlan';
import { AlertBanner, ModalDialog } from './FeedbackUI';
import MedicamentoPaso1 from './MedicamentoPaso1';
import MedicamentoPaso2 from './MedicamentoPaso2';

const TOMAS_POR_PAUTA = { '1_dia': 1, '2_dia': 2, '3_dia': 3, '4_dia': 4, '6_dia': 6 };

/**
 * Asistente de 2 páginas (1: Datos y caja · 2: Frecuencia, dosis por toma y duración) sin reloj obligatorio.
 */
export default function MedicamentoFormModal({
  isOpen,
  medicamentoEditando,
  onClose,
  onGuardarMedicamento
}) {
  const [paso, setPaso] = useState(1);
  const [errorForm, setErrorForm] = useState('');
  const [nombre, setNombre] = useState('');
  const [dosis, setDosis] = useState('');
  const [proposito, setProposito] = useState('');
  const [indicacionToma, setIndicacionToma] = useState('');
  const [stock, setStock] = useState('0');
  const [tipoFormato, setTipoFormato] = useState('pastilla');
  const [cantidadPorToma, setCantidadPorToma] = useState('1');

  const [tipoFrecuencia, setTipoFrecuencia] = useState('diario');
  const [diasSemana, setDiasSemana] = useState([1, 3, 5]);
  const [fechaInicioCiclo, setFechaInicioCiclo] = useState(() => formatearFechaLocalISO());
  const [diaMes, setDiaMes] = useState(() => String(new Date().getDate()));
  const [pauta, setPauta] = useState('1_dia');
  const [horasSugeridas, setHorasSugeridas] = useState(() => obtenerHorasPorDefecto('diario', '1_dia'));
  const [esTemporal, setEsTemporal] = useState(false);
  const [duracionDias, setDuracionDias] = useState('7');

  useEffect(() => {
    if (!isOpen) return;
    setPaso(1);
    setErrorForm('');

    if (medicamentoEditando) {
      const med = medicamentoEditando;
      const diasGuardados = Array.isArray(med.diasSemana) && med.diasSemana.length > 0 ? med.diasSemana : [1, 3, 5];
      setNombre(med.nombre || '');
      setDosis(med.dosis || '');
      setProposito(limpiarProposito(med.proposito));
      setIndicacionToma(med.indicacionToma || '');
      setStock(String(med.stock ?? '0'));
      setTipoFormato(med.tipoFormato && FORMATO_META[med.tipoFormato] ? med.tipoFormato : 'pastilla');
      setCantidadPorToma(String(med.cantidadPorToma || 1));
      setTipoFrecuencia(med.tipoFrecuencia || 'diario');
      setDiasSemana(med.tipoFrecuencia === 'semanal' ? [diasGuardados[0]] : diasGuardados);
      setFechaInicioCiclo(med.fechaInicioCiclo || formatearFechaLocalISO());
      setDiaMes(String(med.diaMes || new Date().getDate()));
      const pautaInit = pautaDesdeFrecuenciaHoras(med.frecuenciaHoras, med.pauta);
      setPauta(pautaInit);
      setHorasSugeridas(ajustarHorasSegunPauta(med.horasSugeridas, med.tipoFrecuencia || 'diario', pautaInit));
      setEsTemporal(Boolean(med.fechaFin));
      setDuracionDias(String(med.duracionDias || 7));
    } else {
      setNombre('');
      setDosis('');
      setProposito('');
      setIndicacionToma('');
      setStock('0');
      setTipoFormato('pastilla');
      setCantidadPorToma('1');
      setTipoFrecuencia('diario');
      setDiasSemana([1, 3, 5]);
      setFechaInicioCiclo(formatearFechaLocalISO());
      setDiaMes(String(new Date().getDate()));
      setPauta('1_dia');
      setHorasSugeridas(obtenerHorasPorDefecto('diario', '1_dia'));
      setEsTemporal(false);
      setDuracionDias('7');
    }
  }, [isOpen, medicamentoEditando]);

  if (!isOpen) return null;

  const irAPagina = (destino) => {
    setErrorForm('');
    if (destino === 2 && !nombre.trim()) {
      setErrorForm('Escribe el nombre del medicamento para pasar a la página 2.');
      return;
    }
    setPaso(destino);
  };

  const handleCambiarTipoFrecuencia = (nuevoTipo) => {
    setTipoFrecuencia(nuevoTipo);
    setHorasSugeridas(prev => ajustarHorasSegunPauta(prev, nuevoTipo, pauta));
    if (nuevoTipo === 'semanal') {
      setDiasSemana(prev => [Array.isArray(prev) && prev.length > 0 ? prev[0] : 1]);
    } else if (nuevoTipo === 'dias_semana') {
      setDiasSemana(prev => (Array.isArray(prev) && prev.length >= 2 ? prev : [1, 3, 5]));
    } else if (nuevoTipo === 'quincenal') {
      setFechaInicioCiclo(prev => prev || formatearFechaLocalISO());
    } else if (nuevoTipo === 'mensual') {
      setDiaMes(prev => prev || String(new Date().getDate()));
    }
  };

  const handleCambiarPauta = (nuevaPauta) => {
    setPauta(nuevaPauta);
    setHorasSugeridas(prev => ajustarHorasSegunPauta(prev, 'diario', nuevaPauta));
  };

  const handleCambiarHoraSugerida = (idx, valor) => {
    setHorasSugeridas(prev => prev.map((h, i) => (i === idx ? (valor || h) : h)));
  };

  const handleToggleDiaSemana = (diaId) => {
    if (tipoFrecuencia === 'semanal') return setDiasSemana([diaId]);
    if (diasSemana.includes(diaId)) {
      if (diasSemana.length > 1) setDiasSemana(diasSemana.filter(d => d !== diaId));
    } else {
      setDiasSemana([...diasSemana, diaId].sort());
    }
  };

  const guardarFormulario = async () => {
    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      setPaso(1);
      setErrorForm('Escribe el nombre del medicamento.');
      return;
    }

    const freqEquivalente = horasDesdePauta(pauta);
    const propositoFinal = proposito.trim();
    const diasFinal = tipoFrecuencia === 'semanal'
      ? [Array.isArray(diasSemana) && diasSemana.length > 0 ? diasSemana[0] : 1]
      : tipoFrecuencia === 'dias_semana' ? diasSemana : [];

    const diasNum = Math.max(1, parseInt(duracionDias, 10) || 1);
    const fechaFinFinal = !esTemporal
      ? null
      : (medicamentoEditando?.fechaFin && Number(medicamentoEditando.duracionDias) === diasNum
          ? medicamentoEditando.fechaFin
          : calcularFechaFinLocal(diasNum));

    const cantidadTomaNum = Math.max(1, parseInt(cantidadPorToma, 10) || 1);

    const horasFinales = ajustarHorasSegunPauta(horasSugeridas, tipoFrecuencia, pauta);
    const bloquesFinales = horasFinales.map(franjaDesdeHoraHHMM);

    await onGuardarMedicamento({
      nombre: nombreLimpio,
      nombreNormalizado: normalizarTexto(nombreLimpio),
      dosis: dosis.trim(),
      cantidadPorToma: cantidadTomaNum,
      tipoFormato: tipoFormato || 'pastilla',
      tipoFrecuencia,
      diasSemana: diasFinal,
      fechaInicioCiclo: tipoFrecuencia === 'quincenal' ? (fechaInicioCiclo || formatearFechaLocalISO()) : null,
      diaMes: tipoFrecuencia === 'mensual' ? Math.max(1, Math.min(31, parseInt(diaMes, 10) || 1)) : null,
      pauta: tipoFrecuencia === 'diario' ? pauta : 'personalizada',
      frecuenciaHoras: freqEquivalente,
      horasSugeridas: horasFinales,
      bloquesHorarios: bloquesFinales,
      stock: Math.max(0, parseInt(stock, 10) || 0),
      proposito: propositoFinal,
      indicacionToma: indicacionToma.trim(),
      duracionDias: esTemporal ? diasNum : null,
      fechaFin: fechaFinFinal
    }, { pauta });
  };

  const cantNum = Math.max(1, parseInt(cantidadPorToma, 10) || 1);
  const diasVista = Math.max(1, parseInt(duracionDias, 10) || 1);
  const fechaFinVista = esTemporal
    ? (medicamentoEditando?.fechaFin && Number(medicamentoEditando.duracionDias) === diasVista
        ? medicamentoEditando.fechaFin
        : calcularFechaFinLocal(diasVista))
    : null;
  const resumenFrecuencia = obtenerTextoFrecuencia({
    tipoFrecuencia,
    diasSemana,
    pauta,
    cantidadPorToma: cantNum,
    horasProgramadas: [],
    diaMes,
    fechaFin: fechaFinVista
  });
  const totalDiarioEstimado = tipoFrecuencia === 'diario' ? cantNum * (TOMAS_POR_PAUTA[pauta] || 1) : null;

  return (
    <ModalDialog
      abierto={isOpen}
      onClose={onClose}
      ariaLabel={medicamentoEditando ? 'Modificar Medicamento' : 'Nuevo Medicamento'}
      className="fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-lg h-auto max-h-[84dvh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-300 dark:border-slate-800 p-0 overflow-hidden backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col max-h-[84dvh]">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex-shrink-0 bg-white dark:bg-slate-900 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight truncate">
                {medicamentoEditando ? 'Modificar Medicamento' : 'Nuevo Medicamento'}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                Página {paso} de 2 · {paso === 1 ? 'Datos y caja' : 'Frecuencia y cantidad por toma'}
              </p>
            </div>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl flex-shrink-0" aria-label="Cerrar modal">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 1, label: '1. Datos y caja' },
              { id: 2, label: '2. Frecuencia y dosis' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => irAPagina(tab.id)}
                className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition ${
                  paso === tab.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <form
          id="form-med"
          onSubmit={(e) => {
            e.preventDefault();
            if (paso === 1) irAPagina(2);
          }}
          className="flex-1 overflow-y-auto no-scrollbar px-4 sm:px-6 py-5 space-y-4"
        >
          <AlertBanner tipo="error" mensaje={errorForm} />

          {paso === 1 && (
            <MedicamentoPaso1
              nombre={nombre}
              onChangeNombre={(v) => { setNombre(v); setErrorForm(''); }}
              dosis={dosis}
              onChangeDosis={setDosis}
              proposito={proposito}
              onChangeProposito={setProposito}
              indicacionToma={indicacionToma}
              onChangeIndicacionToma={setIndicacionToma}
              tipoFormato={tipoFormato}
              onChangeTipoFormato={setTipoFormato}
              stock={stock}
              onChangeStock={setStock}
            />
          )}

          {paso === 2 && (
            <MedicamentoPaso2
              nombre={nombre}
              dosis={dosis}
              stock={stock}
              tipoFrecuencia={tipoFrecuencia}
              onCambiarTipoFrecuencia={handleCambiarTipoFrecuencia}
              pauta={pauta}
              onCambiarPauta={handleCambiarPauta}
              diasSemana={diasSemana}
              onToggleDiaSemana={handleToggleDiaSemana}
              fechaInicioCiclo={fechaInicioCiclo}
              onCambiarFechaInicioCiclo={setFechaInicioCiclo}
              diaMes={diaMes}
              onCambiarDiaMes={setDiaMes}
              horasSugeridas={horasSugeridas}
              onCambiarHoraSugerida={handleCambiarHoraSugerida}
              cantidadPorToma={cantidadPorToma}
              onChangeCantidadPorToma={setCantidadPorToma}
              cantNum={cantNum}
              totalDiarioEstimado={totalDiarioEstimado}
              esTemporal={esTemporal}
              onChangeEsTemporal={setEsTemporal}
              duracionDias={duracionDias}
              onChangeDuracionDias={setDuracionDias}
              fechaFinVista={fechaFinVista}
              resumenFrecuencia={resumenFrecuencia}
            />
          )}
        </form>

        <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex gap-2.5 sm:gap-3 flex-shrink-0 z-10">
          <button
            key={paso === 1 ? 'btn-cancelar' : 'btn-atras'}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              if (paso === 1) onClose();
              else setPaso(1);
            }}
            className="flex-1 min-h-14 h-auto py-2.5 px-3 rounded-2xl border border-slate-300 dark:border-slate-700 font-bold text-xs sm:text-sm text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 leading-tight"
          >
            {paso > 1 && <ArrowLeft className="w-4 h-4 shrink-0" />}
            <span>{paso === 1 ? 'Cancelar' : 'Atrás (1/2)'}</span>
          </button>

          {paso === 1 ? (
            <button
              key="btn-siguiente"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                irAPagina(2);
              }}
              className="flex-1 min-h-14 h-auto py-2.5 px-3 bg-sky-600 hover:bg-sky-700 text-white font-black rounded-2xl text-sm sm:text-base shadow-lg shadow-sky-600/30 flex items-center justify-center gap-1.5 leading-tight"
            >
              <span>Siguiente (2/2)</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <button
              key="btn-guardar"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                guardarFormulario();
              }}
              className="flex-1 min-h-14 h-auto py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl text-sm sm:text-base shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1.5 leading-tight"
            >
              <Check className="w-5 h-5 shrink-0" />
              <span>{medicamentoEditando ? 'Guardar' : 'Registrar'}</span>
            </button>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
