import React, { useState, useMemo } from 'react';
import { X, Copy, Check, Printer, Share2, FileText, QrCode } from 'lucide-react';
import { calcularEdad, obtenerTextoFrecuencia, formatearFechaES } from '../utils/timeUtils';
import { obtenerIconoFormato } from '../utils/formatoUtils';
import { ordenarPorNombre } from '../utils/archivoUtils';
import { registrarLog } from '../utils/logger';
import { generarMatrizQR } from '../utils/qrOffline';
import { useCopiarConConfirmacion } from '../utils/uiHooks';
import { ModalDialog } from './FeedbackUI';

function construirTextoResumen({ paciente, medicamentosActivos, fechaGenerado }) {
  const nombreCompleto = `${paciente?.nombre || ''} ${paciente?.apellido || ''}`.trim() || 'No especificado';
  const tipoSangre = paciente?.tipoSangre || paciente?.grupoSanguineo;
  const lineas = [
    'RESUMEN MÉDICO — MI PASTILLERO',
    `Paciente: ${nombreCompleto}`
  ];

  if (paciente?.fechaNacimiento) lineas.push(`Edad: ${calcularEdad(paciente.fechaNacimiento)}`);
  if (tipoSangre) lineas.push(`Tipo de sangre: ${tipoSangre}`);
  if (paciente?.alergias) lineas.push(`Alergias: ${paciente.alergias}`);
  if (paciente?.condiciones) lineas.push(`Condiciones médicas: ${paciente.condiciones}`);
  lineas.push(`Generado: ${fechaGenerado}`);

  lineas.push('', `MEDICAMENTOS ACTIVOS (${medicamentosActivos.length}):`);

  if (medicamentosActivos.length === 0) {
    lineas.push('• Sin tratamientos activos registrados.');
  } else {
    medicamentosActivos.forEach(med => {
      const cant = Math.max(1, Number(med.cantidadPorToma) || 1);
      const unidad = `${cant} ${cant === 1 ? 'unidad' : 'unidades'}`;
      const gramaje = med.dosis ? ` · ${med.dosis}` : '';
      lineas.push(`• ${med.nombre} (${unidad}${gramaje}) — ${obtenerTextoFrecuencia(med)}`);
    });
  }

  return lineas.join('\n');
}

export default function ResumenMedicoDialog({
  abierto,
  paciente,
  medicamentos = [],
  estaOnline = true,
  onCerrar
}) {
  const [copiado, copiarTexto] = useCopiarConConfirmacion(2500);
  const [verQR, setVerQR] = useState(false);

  const activos = useMemo(() => ordenarPorNombre(medicamentos.filter(m => m.activo)), [medicamentos]);
  const textoQR = useMemo(() => {
    const nom = `${paciente?.nombre || ''} ${paciente?.apellido || ''}`.trim() || 'Paciente';
    const sang = paciente?.tipoSangre || '';
    const aler = paciente?.alergias ? ` | Alg:${paciente.alergias}` : '';
    const lista = activos.map(m => `${m.nombre}${m.dosis ? ` ${m.dosis}` : ''}`).join(', ');
    return `PASTILLERO|${nom}${sang ? `|${sang}` : ''}${aler}|Meds:${lista || 'Ninguno'}`;
  }, [paciente, activos]);

  const matrizQR = useMemo(() => (abierto && verQR ? generarMatrizQR(textoQR) : null), [abierto, verQR, textoQR]);

  if (!abierto) return null;

  const fechaGenerado = formatearFechaES(new Date(), { day: '2-digit', month: 'long', year: 'numeric' });
  const textoResumen = construirTextoResumen({ paciente, medicamentosActivos: activos, fechaGenerado });

  const handleCopiar = async () => {
    const ok = await copiarTexto(textoResumen);
    if (ok) {
      registrarLog('SISTEMA', 'RESUMEN_MEDICO_COPIADO', 'Resumen clínico copiado al portapapeles');
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(textoResumen)}`;

  return (
    <ModalDialog
      abierto={abierto}
      onClose={onCerrar}
      ariaLabel="Resumen para Consulta"
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg max-h-[88dvh] rounded-3xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0 shadow-2xl backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm overflow-hidden"
    >
      <div className="flex flex-col max-h-[88dvh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <h3 className="text-base font-black text-slate-900 dark:text-white">Resumen para Consulta</h3>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar resumen médico"
            className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto no-scrollbar space-y-4 text-sm text-slate-800 dark:text-slate-200">
          {/* Ficha del paciente: Nombre -> Edad -> Tipo de sangre -> Alergias -> Generado */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 space-y-2.5">
            <h4 className="text-xl font-black text-slate-900 dark:text-white leading-tight">
              {`${paciente?.nombre || ''} ${paciente?.apellido || ''}`.trim() || 'Resumen del Paciente'}
            </h4>
            <div className="grid grid-cols-1 gap-1.5 text-xs pt-1.5 border-t border-slate-200 dark:border-slate-700/70">
              {paciente?.fechaNacimiento && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Edad</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {calcularEdad(paciente.fechaNacimiento)}
                  </span>
                </div>
              )}
              {(paciente?.tipoSangre || paciente?.grupoSanguineo) && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Tipo de sangre</span>
                  <span className="font-black text-rose-600 dark:text-rose-400">
                    {paciente.tipoSangre || paciente.grupoSanguineo}
                  </span>
                </div>
              )}
              {paciente?.alergias && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-red-600 dark:text-red-400 font-bold shrink-0">Alergias</span>
                  <span className="font-semibold text-right text-slate-800 dark:text-slate-200">
                    {paciente.alergias}
                  </span>
                </div>
              )}
              {paciente?.condiciones && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-500 font-semibold shrink-0">Condiciones</span>
                  <span className="font-semibold text-right text-slate-800 dark:text-slate-200">
                    {paciente.condiciones}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/50">
                <span className="text-slate-500 font-semibold">Generado</span>
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  {fechaGenerado}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h5 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Tratamientos activos ({activos.length})
            </h5>
            {activos.length === 0 ? (
              <p className="text-xs text-slate-500">Sin medicamentos activos registrados.</p>
            ) : (
              <ul className="space-y-2.5">
                {activos.map(med => {
                  const cant = Math.max(1, Number(med.cantidadPorToma) || 1);
                  return (
                    <li
                      key={med.id}
                      className="tomas-container rounded-2xl p-3.5 bg-white dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 shadow-sm flex items-start gap-2.5"
                    >
                      {obtenerIconoFormato(med.tipoFormato, 'w-5 h-5 mt-0.5')}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="font-black text-slate-900 dark:text-white leading-snug med-title-fluid">
                          {med.nombre}
                        </div>
                        <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                          {cant} {cant === 1 ? 'unidad' : 'unidades'}
                          {med.dosis ? ` · ${med.dosis}` : ''}
                        </div>
                        <div className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-400">
                          {obtenerTextoFrecuencia(med)}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {verQR && matrizQR && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center space-y-2 no-print">
              <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                Código QR Clínico Offline
              </p>
              <div className="inline-block p-3 bg-white rounded-2xl shadow-sm">
                <svg
                  width={176}
                  height={176}
                  viewBox={`0 0 ${matrizQR.size} ${matrizQR.size}`}
                  shapeRendering="crispEdges"
                  aria-label="Código QR del resumen médico"
                >
                  <rect width={matrizQR.size} height={matrizQR.size} fill="#ffffff" />
                  {matrizQR.grid.map((fila, r) =>
                    fila.map((celda, c) =>
                      celda ? <rect key={`${r}_${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
                    )
                  )}
                </svg>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Escaneable desde la cámara de otro dispositivo sin conexión a internet.
              </p>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 no-print">
          <button
            type="button"
            onClick={() => setVerQR(prev => !prev)}
            className={`min-h-11 h-auto py-2 px-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 leading-tight border ${
              verQR
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300'
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>{verQR ? 'Ocultar QR' : 'QR Offline'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopiar}
            className="min-h-11 h-auto py-2 px-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 leading-tight"
          >
            {copiado ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
            <span>{copiado ? 'Copiado' : 'Copiar'}</span>
          </button>

          {estaOnline ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => registrarLog('SISTEMA', 'RESUMEN_MEDICO_WHATSAPP', 'Resumen clínico abierto en WhatsApp')}
              className="min-h-11 h-auto py-2 px-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 leading-tight"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              title="WhatsApp requiere conexión a internet. Usa Copiar o Imprimir."
              className="min-h-11 h-auto py-2 px-2.5 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-400 text-xs font-bold flex items-center justify-center gap-1.5 leading-tight cursor-not-allowed"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>Sin red</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              registrarLog('SISTEMA', 'RESUMEN_MEDICO_IMPRESO', 'Diálogo de impresión abierto');
              window.print();
            }}
            className="min-h-11 h-auto py-2 px-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 leading-tight"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
