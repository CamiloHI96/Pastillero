import React from 'react';
import { calcularAtrasoToma } from '../utils/horariosPlan';
import { obtenerHorasEfectivasMed } from '../utils/adherenciaUtils';
import { SeccionCompletadasHoy, ItemFranjaHoy } from './HoyHeroPlan';
import TarjetaMedicamentoHoy from './TarjetaMedicamentoHoy';

/**
 * Renderiza la lista diaria de Hoy en modo Franjas Horarias, Lista rápida o Tarjetas agrupadas.
 */
export default function FranjasHoyLista({
  hoy,
  esHoy,
  modoGrande,
  vistaCompacta,
  tieneHorariosOrganizados,
  franjasVisibles,
  franjaActualId,
  ordenActual,
  itemsCompletadosFranjas,
  gruposMedicamentos,
  gruposPendientes,
  gruposCompletados,
  tomasCompletadasCount,
  verCompletadas,
  onToggleCompletadas,
  detallesAbiertos,
  procesandoToma,
  diasRestantesPorMed,
  onToggleDetalle,
  onMarcarTomado,
  onDeshacerToma,
  onMarcarNoTomado
}) {
  const renderItemFranja = (item, keyPrefix = '') => {
    const horasMed = obtenerHorasEfectivasMed(item.medicamento);
    const horaEfectiva = item.horaSugerida || horasMed[item.idxEnMed] || horasMed[0] || '';
    const atraso = esHoy && !item.toma.estaResuelta ? calcularAtrasoToma(horaEfectiva, hoy) : null;
    return (
      <ItemFranjaHoy
        key={`${keyPrefix}${item.medicamento.id}_${item.toma.horaProgramadaId}`}
        item={{ ...item, horaSugerida: horaEfectiva }}
        vistaCompacta={vistaCompacta}
        esHoy={esHoy}
        modoGrande={modoGrande}
        detalleVisible={Boolean(detallesAbiertos[item.medicamento.id])}
        procesandoToma={procesandoToma}
        textoDiasRestantes={diasRestantesPorMed.get(item.medicamento.id) ?? ''}
        textoAtraso={atraso?.textoAtraso || ''}
        onToggleDetalle={onToggleDetalle}
        onMarcarTomado={onMarcarTomado}
        onDeshacerToma={onDeshacerToma}
        onMarcarNoTomado={onMarcarNoTomado}
      />
    );
  };

  if (tieneHorariosOrganizados) {
    return (
      <div className="space-y-5">
        {franjasVisibles.map((franja) => {
          const pendientesFranja = franja.itemsVisibles.length;
          const totalFranja = franja.items.length;
          const hechasFranja = totalFranja - pendientesFranja;
          const esActual = esHoy && franja.id === franjaActualId;
          const esRezagada = esHoy && franja.id !== 'durante_dia' && franja.orden < ordenActual;

          return (
            <section key={franja.id} id={`franja-${franja.id}`} className="space-y-3 scroll-mt-24">
              <div className={`p-4 sm:p-5 rounded-3xl border flex items-center justify-between gap-3 card-enter ${
                esActual
                  ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 dark:border-sky-700 shadow-sm'
                  : esRezagada
                  ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800/70 shadow-sm'
                  : 'bg-white dark:bg-slate-800/80 border-slate-300 dark:border-slate-700'
              }`}>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-2xl leading-none">{franja.emoji}</span>
                    <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-tight">
                      {franja.label}
                    </h3>
                    {esActual && (
                      <span className="text-xs font-black uppercase px-2.5 py-0.5 rounded-full bg-sky-600 text-white">
                        Ahora
                      </span>
                    )}
                    {esRezagada && (
                      <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-500 text-white">
                        Pendiente desde {franja.label}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    {franja.sub}
                  </p>
                </div>

                <span className="text-xs sm:text-sm font-black px-3 py-1.5 rounded-2xl shrink-0 border bg-slate-100 dark:bg-slate-700/80 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600">
                  {esHoy ? `${pendientesFranja} ${pendientesFranja === 1 ? 'pendiente' : 'pendientes'}` : `${totalFranja} ${totalFranja === 1 ? 'toma' : 'tomas'}`}
                  {esHoy && hechasFranja > 0 ? ` (${hechasFranja}/${totalFranja})` : ''}
                </span>
              </div>

              <div className="space-y-3">
                {franja.itemsVisibles.map((item) => renderItemFranja(item, 'pend_'))}
              </div>
            </section>
          );
        })}

        {esHoy && (
          <SeccionCompletadasHoy total={itemsCompletadosFranjas.length} abierta={verCompletadas} onToggle={onToggleCompletadas}>
            {itemsCompletadosFranjas.map((item) => renderItemFranja(item, 'done_'))}
          </SeccionCompletadasHoy>
        )}
      </div>
    );
  }

  if (vistaCompacta) {
    return (
      <div className="space-y-2.5">
        {gruposMedicamentos.flatMap(g =>
          g.tomas
            .map((toma, idx) => ({ medicamento: g.medicamento, toma, idxEnMed: idx, totalMed: g.tomas.length }))
            .filter(item => !esHoy || !item.toma.estaResuelta)
        ).map(item => renderItemFranja(item, 'flat_'))}

        {esHoy && (
          <SeccionCompletadasHoy total={tomasCompletadasCount} abierta={verCompletadas} onToggle={onToggleCompletadas}>
            {gruposMedicamentos.flatMap(g =>
              g.tomas
                .map((toma, idx) => ({ medicamento: g.medicamento, toma, idxEnMed: idx, totalMed: g.tomas.length }))
                .filter(item => item.toma.estaResuelta)
            ).map(item => renderItemFranja(item, 'flat_done_'))}
          </SeccionCompletadasHoy>
        )}
      </div>
    );
  }

  const renderTarjetaGrupo = (g) => {
    const horasMed = obtenerHorasEfectivasMed(g.medicamento);
    const idxPendiente = Math.max(0, g.tomas.findIndex(t => !t.estaResuelta));
    const hora = horasMed[idxPendiente] || horasMed[0] || '';
    const atraso = esHoy && g.tomas.some(t => !t.estaResuelta) ? calcularAtrasoToma(hora, hoy) : null;
    return (
      <TarjetaMedicamentoHoy
        key={g.medicamento.id}
        medicamento={g.medicamento}
        tomas={g.tomas}
        horaSugerida={hora}
        textoAtraso={atraso?.textoAtraso || ''}
        headingLevel="h3"
        textoDiasRestantes={diasRestantesPorMed.get(g.medicamento.id) ?? ''}
        esHoy={esHoy}
        modoGrande={modoGrande}
        detalleVisible={Boolean(detallesAbiertos[g.medicamento.id])}
        procesandoToma={procesandoToma}
        onToggleDetalle={onToggleDetalle}
        onMarcarTomado={onMarcarTomado}
        onDeshacerToma={onDeshacerToma}
        onMarcarNoTomado={onMarcarNoTomado}
      />
    );
  };

  return (
    <div className="space-y-3">
      {gruposPendientes.map(renderTarjetaGrupo)}
      {gruposCompletados.length > 0 && (
        gruposPendientes.length > 0 ? (
          <SeccionCompletadasHoy total={gruposCompletados.length} abierta={verCompletadas} onToggle={onToggleCompletadas}>
            {gruposCompletados.map(renderTarjetaGrupo)}
          </SeccionCompletadasHoy>
        ) : (
          <div className="space-y-2.5 pt-1">
            {gruposCompletados.map(renderTarjetaGrupo)}
          </div>
        )
      )}
    </div>
  );
}
