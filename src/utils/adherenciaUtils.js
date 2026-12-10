/**
 * Lógica clínica pura para horas efectivas, dosis no tomadas de días previos y adherencia real.
 */
import { calcularTomasDelDia, formatearFechaLocalISO } from './timeUtils.js';
import { obtenerHorasPorDefecto, franjaDesdeHoraHHMM, calcularAtrasoToma } from './horariosPlan.js';

/**
 * Devuelve horas HH:mm efectivas del medicamento (propias o inferidas según su pauta).
 */
export function obtenerHorasEfectivasMed(med) {
  if (!med) return ['08:00'];
  const validas = Array.isArray(med.horasSugeridas)
    ? med.horasSugeridas.filter(h => /^([01]?\d|2[0-3]):([0-5]\d)$/.test(String(h || '').trim()))
    : [];
  if (validas.length > 0) return validas;
  return obtenerHorasPorDefecto(med.tipoFrecuencia || 'diario', med.pauta || '1_dia');
}

/**
 * Devuelve bloques de franja efectivos del medicamento (propios o inferidos desde sus horas).
 */
export function obtenerBloquesEfectivosMed(med) {
  if (Array.isArray(med?.bloquesHorarios) && med.bloquesHorarios.length > 0) {
    return med.bloquesHorarios;
  }
  return obtenerHorasEfectivasMed(med).map(franjaDesdeHoraHHMM);
}

function esMedActivoEnFecha(med, fechaStr) {
  if (!med || med.activo === false) return false;
  if (med.creadoEn) {
    const fechaCreacion = new Date(med.creadoEn);
    if (!Number.isNaN(fechaCreacion.getTime())) {
      const creadoStr = formatearFechaLocalISO(fechaCreacion);
      if (fechaStr < creadoStr) return false;
    }
  }
  return true;
}

export function esEstadoTomado(estado) {
  return estado === 'tomado';
}

export function esEstadoNoTomado(estado) {
  return typeof estado === 'string' && estado.startsWith('no_tomado');
}

export function obtenerMotivoNoTomado(estado) {
  if (!esEstadoNoTomado(estado)) return '';
  const idx = estado.indexOf(':');
  return idx >= 0 ? estado.slice(idx + 1).trim() : '';
}

export function construirSetTomasConfirmadas(historial = []) {
  const set = new Set();
  for (const h of historial) {
    if (esEstadoTomado(h?.estado) && h.medicamentoId != null && h.horaProgramada) {
      set.add(`${h.medicamentoId}_${h.horaProgramada}`);
    }
  }
  return set;
}

export function construirSetTomasResueltas(historial = []) {
  const set = new Set();
  for (const h of historial) {
    if ((esEstadoTomado(h?.estado) || esEstadoNoTomado(h?.estado)) && h.medicamentoId != null && h.horaProgramada) {
      set.add(`${h.medicamentoId}_${h.horaProgramada}`);
    }
  }
  return set;
}

/**
 * Lista las tomas esperadas para una fecha que no fueron confirmadas ni marcadas como no tomadas.
 */
export function calcularTomasPendientesDia(
  medicamentos = [],
  historial = [],
  fechaDia = new Date(),
  { respetarCreacion = true, tomadasSet = null, soloVencidasHasta = null } = {}
) {
  const fechaStr = formatearFechaLocalISO(fechaDia);
  const resueltas = tomadasSet || construirSetTomasResueltas(historial);
  const pendientes = [];
  const minHasta = soloVencidasHasta instanceof Date
    ? soloVencidasHasta.getHours() * 60 + soloVencidasHasta.getMinutes()
    : null;

  for (const med of medicamentos) {
    if (!med || med.activo === false) continue;
    if (respetarCreacion && !esMedActivoEnFecha(med, fechaStr)) continue;
    const tomas = calcularTomasDelDia(med, fechaDia);
    if (tomas.length === 0) continue;
    const horas = obtenerHorasEfectivasMed(med);

    tomas.forEach((toma, idx) => {
      if (resueltas.has(`${med.id}_${toma.horaProgramadaId}`)) return;
      const horaSugerida = horas[idx] || horas[0] || '08:00';
      if (minHasta !== null) {
        const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(horaSugerida).trim());
        if (m && Number(m[1]) * 60 + Number(m[2]) > minHasta) return;
      }
      pendientes.push({
        medicamento: med,
        toma,
        horaSugerida,
        idxEnMed: idx,
        totalMed: tomas.length
      });
    });
  }

  return pendientes.sort((a, b) => {
    const ha = String(a.horaSugerida || '99:99').padStart(5, '0');
    const hb = String(b.horaSugerida || '99:99').padStart(5, '0');
    if (ha !== hb) return ha.localeCompare(hb);
    return (a.medicamento.nombre || '').localeCompare(b.medicamento.nombre || '');
  });
}

/**
 * Calcula el porcentaje real de adherencia en una ventana de días (tomas tomadas / tomas esperadas).
 * En el día actual solo exige las tomas ya confirmadas o cuyo horario ya superó su margen.
 */
export function calcularAdherenciaReal(medicamentos = [], historial = [], hoy = new Date(), dias = 7) {
  const activos = medicamentos.filter(m => m && m.activo !== false);
  if (activos.length === 0) {
    return { porcentaje: 100, tomadas: 0, esperadas: 0 };
  }

  const confirmadas = construirSetTomasConfirmadas(historial);
  let esperadas = 0;
  let tomadas = 0;

  for (let offset = 0; offset < dias; offset++) {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - offset, 12, 0, 0);
    const fechaStr = formatearFechaLocalISO(fecha);

    for (const med of activos) {
      if (!esMedActivoEnFecha(med, fechaStr)) continue;
      const tomasDia = calcularTomasDelDia(med, fecha);
      const horas = obtenerHorasEfectivasMed(med);

      tomasDia.forEach((toma, idx) => {
        const tomada = confirmadas.has(`${med.id}_${toma.horaProgramadaId}`);
        if (offset === 0) {
          const hora = horas[idx] || horas[0] || '';
          const vencida = Boolean(hora && calcularAtrasoToma(hora, hoy, 0));
          if (tomada || vencida) {
            esperadas++;
            if (tomada) tomadas++;
          }
        } else {
          esperadas++;
          if (tomada) tomadas++;
        }
      });
    }
  }

  const porcentaje = esperadas > 0 ? Math.min(100, Math.round((tomadas / esperadas) * 100)) : 100;
  return { porcentaje, tomadas, esperadas };
}
