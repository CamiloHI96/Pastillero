/**
 * Utilidades de fechas locales, frecuencias clínicas sin hora fija y adherencia.
 */

const DIAS_SEMANA_NOMBRES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_SEMANA_COMPLETOS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/**
 * Calcula la edad a partir de la fecha de nacimiento (YYYY-MM-DD).
 */
export function calcularEdad(fechaNacimiento) {
  if (!fechaNacimiento) return 'No especificada';
  const hoy = new Date();
  const cumpleanos = new Date(fechaNacimiento);
  if (isNaN(cumpleanos.getTime())) return 'Inválida';

  let edad = hoy.getFullYear() - cumpleanos.getFullYear();
  const mes = hoy.getMonth() - cumpleanos.getMonth();
  if (mes < 0 || (mes === 0 && hoy.getDate() < cumpleanos.getDate())) edad--;
  return edad >= 0 ? `${edad} años` : 'Inválida';
}

export const PAUTA_A_HORAS = { '6_dia': 4, '4_dia': 6, '3_dia': 8, '2_dia': 12, '1_dia': 24 };
export const HORAS_A_PAUTA = { 4: '6_dia', 6: '4_dia', 8: '3_dia', 12: '2_dia', 24: '1_dia' };

/**
 * Convierte pauta ('1_dia'..'6_dia') <-> frecuenciaHoras (4..24) usando mapa único.
 */
export function pautaDesdeFrecuenciaHoras(frecuenciaHoras, pautaGuardada = '') {
  if (pautaGuardada && pautaGuardada !== 'personalizada' && PAUTA_A_HORAS[pautaGuardada]) {
    return pautaGuardada;
  }
  return HORAS_A_PAUTA[Number(frecuenciaHoras)] || '1_dia';
}

export function horasDesdePauta(pauta) {
  return PAUTA_A_HORAS[pauta] || 24;
}

/**
 * Formatea un Date o timestamp a fecha y hora legible según la hora local del dispositivo.
 */
export function formatearFechaHora(fecha) {
  if (!fecha) return '-';
  return new Date(fecha).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/**
 * Formatea una fecha en español usando siempre la hora y zona horaria local del dispositivo.
 */
export function formatearFechaES(fecha = new Date(), opciones = { day: 'numeric', month: 'long', year: 'numeric' }) {
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('es', opciones);
}

function parsearFechaLocalInicio(fechaStr, fallbackIso) {
  if (typeof fechaStr === 'string' && /^\d{4}-\d{2}-\d{2}/.test(fechaStr)) {
    const [anio, mes, dia] = fechaStr.substring(0, 10).split('-').map(Number);
    return new Date(anio, (mes || 1) - 1, dia || 1, 0, 0, 0, 0);
  }
  if (fallbackIso) {
    const d = new Date(fallbackIso);
    if (!isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  }
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 0, 0, 0, 0);
}

/**
 * Formatea una fecha a YYYY-MM-DD en horario local (evita desfases UTC nocturnos).
 */
export function formatearFechaLocalISO(fecha = new Date()) {
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Calcula la fecha final local (YYYY-MM-DD, inclusive) a partir de una duración en días.
 */
export function calcularFechaFinLocal(duracionDias, fechaBase = new Date()) {
  const dias = Math.max(1, parseInt(duracionDias, 10) || 1);
  const fin = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), fechaBase.getDate() + (dias - 1), 0, 0, 0, 0);
  return formatearFechaLocalISO(fin);
}

/**
 * Verifica si el día de referencia sigue dentro del periodo activo del medicamento (si tiene fechaFin).
 */
export function estaDentroDeDuracion(medicamento, diaReferencia = new Date()) {
  if (!medicamento?.fechaFin) return true;
  const fin = parsearFechaLocalInicio(medicamento.fechaFin);
  const ref = new Date(diaReferencia.getFullYear(), diaReferencia.getMonth(), diaReferencia.getDate(), 0, 0, 0, 0);
  return ref.getTime() <= fin.getTime();
}

export function esTratamientoFinalizado(medicamento, diaReferencia = new Date()) {
  return Boolean(medicamento?.fechaFin && !estaDentroDeDuracion(medicamento, diaReferencia));
}

/**
 * Obtiene una descripción legible de la pauta y días de administración.
 */
export function obtenerTextoFrecuencia(medicamento) {
  if (!medicamento) return '';
  const { tipoFrecuencia, diasSemana, pauta, diaMes, fechaFin, cantidadPorToma } = medicamento;
  const cantNum = Math.max(1, parseInt(cantidadPorToma, 10) || 1);
  const prefijoCantidad = cantNum > 1 ? `${cantNum} por toma · ` : '';

  let base = '';
  if (tipoFrecuencia === 'dias_semana' && Array.isArray(diasSemana) && diasSemana.length > 0) {
    base = diasSemana.map(d => DIAS_SEMANA_NOMBRES[d] || d).join(', ');
  } else if (tipoFrecuencia === 'semanal' && Array.isArray(diasSemana) && diasSemana.length > 0) {
    base = `Cada ${DIAS_SEMANA_COMPLETOS[diasSemana[0]] || 'Día fijado'}`;
  } else if (tipoFrecuencia === 'quincenal') {
    base = 'Cada 15 días (Quincenal)';
  } else if (tipoFrecuencia === 'mensual') {
    base = `Cada día ${diaMes || 1} del mes`;
  } else {
    const pautasMapa = {
      '6_dia': 'Cada 4h · 6 al día',
      '4_dia': 'Cada 6h · 4 al día',
      '3_dia': 'Cada 8h · 3 al día',
      '2_dia': 'Cada 12h · 2 al día',
      '1_dia': 'Cada 24h · 1 al día'
    };
    base = `Diario (${pautasMapa[pauta] || pautasMapa['1_dia']})`;
  }

  return `${prefijoCantidad}${fechaFin ? `${base} · Hasta ${fechaFin}` : base}`;
}

function coincideFrecuenciaDia(medicamento, diaReferencia) {
  if (!estaDentroDeDuracion(medicamento, diaReferencia)) return false;

  const { tipoFrecuencia, diasSemana, fechaInicioCiclo, creadoEn, diaMes } = medicamento;

  if (tipoFrecuencia === 'dias_semana' || tipoFrecuencia === 'semanal') {
    const diasConfigurados = Array.isArray(diasSemana) ? diasSemana : [];
    return diasConfigurados.includes(diaReferencia.getDay());
  }

  if (tipoFrecuencia === 'quincenal') {
    const fechaBase = parsearFechaLocalInicio(fechaInicioCiclo, creadoEn);
    const fechaRef = new Date(diaReferencia.getFullYear(), diaReferencia.getMonth(), diaReferencia.getDate(), 0, 0, 0, 0);
    const diffDias = Math.round((fechaRef.getTime() - fechaBase.getTime()) / (24 * 60 * 60 * 1000));
    return diffDias >= 0 && diffDias % 15 === 0;
  }

  if (tipoFrecuencia === 'mensual') {
    const diaConfig = Math.max(1, Math.min(31, Number(diaMes) || 1));
    const ultimoDiaMes = new Date(diaReferencia.getFullYear(), diaReferencia.getMonth() + 1, 0).getDate();
    return diaReferencia.getDate() === Math.min(diaConfig, ultimoDiaMes);
  }

  return true;
}

/**
 * Genera la lista de tomas para el día indicado soportando todas las frecuencias clínicas.
 */
export function calcularTomasDelDia(medicamento, diaReferencia = new Date()) {
  if (!coincideFrecuenciaDia(medicamento, diaReferencia)) return [];

  const yyyy = diaReferencia.getFullYear();
  const fechaBaseStr = formatearFechaLocalISO(diaReferencia);
  const cantidadPorToma = Math.max(1, parseInt(medicamento.cantidadPorToma, 10) || 1);

  const mapaCantidad = { '6_dia': 6, '4_dia': 4, '3_dia': 3, '2_dia': 2, '1_dia': 1 };
  let cantidad = 1;
  if (!medicamento.tipoFrecuencia || medicamento.tipoFrecuencia === 'diario') {
    cantidad = mapaCantidad[medicamento.pauta]
      || (medicamento.frecuenciaHoras ? Math.max(1, Math.round(24 / Number(medicamento.frecuenciaHoras))) : 0)
      || (Array.isArray(medicamento.horasProgramadas) && medicamento.horasProgramadas.length > 0
          ? medicamento.horasProgramadas.length
          : 1);
  }

  return Array.from({ length: cantidad }, (_, i) => {
    const num = i + 1;
    const timestamp = new Date(yyyy, diaReferencia.getMonth(), diaReferencia.getDate(), 8, num, 0).getTime();
    return {
      horaProgramadaId: `${fechaBaseStr}#toma-${num}`,
      timestamp,
      horaTexto: cantidad === 1 ? 'Durante el día' : `Toma ${num} de ${cantidad}`,
      cantidadPorToma,
      sinHora: true
    };
  });
}

/**
 * Busca la próxima fecha en que corresponde administrar un medicamento (hasta 40 días).
 */
export function obtenerProximaFechaToma(medicamento, desdeDia = new Date()) {
  if (!medicamento) return null;
  for (let i = 1; i <= 40; i++) {
    const candidato = new Date(desdeDia.getFullYear(), desdeDia.getMonth(), desdeDia.getDate() + i, 12, 0, 0);
    if (coincideFrecuenciaDia(medicamento, candidato)) return candidato;
  }
  return null;
}

/**
 * Calcula los días consecutivos recientes con 100% de tomas completadas (usando Set O(1)).
 */
export function calcularRachaCumplimiento(medicamentos = [], historial = [], hoy = new Date()) {
  const activos = medicamentos.filter(m => m && m.activo !== false);
  if (activos.length === 0) return 0;

  const tomasCompletadasSet = new Set();
  for (const h of historial) {
    if (h?.estado === 'tomado' && h.medicamentoId != null && h.horaProgramada) {
      tomasCompletadasSet.add(`${h.medicamentoId}_${h.horaProgramada}`);
    }
  }

  let racha = 0;
  for (let offset = 0; offset <= 30; offset++) {
    const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - offset, 12, 0, 0);
    const tomasDia = activos.flatMap(m =>
      calcularTomasDelDia(m, dia).map(t => `${m.id}_${t.horaProgramadaId}`)
    );
    if (tomasDia.length === 0) continue;

    const todasTomadas = tomasDia.every(clave => tomasCompletadasSet.has(clave));
    if (todasTomadas) {
      racha++;
    } else if (offset > 0) {
      break;
    }
  }
  return racha;
}

/**
 * Estima los días reales de autonomía de inventario según consumo por toma y frecuencia.
 */
export function calcularDiasStockRestante(medicamento) {
  if (!medicamento) return null;
  const stock = Math.max(0, Number(medicamento.stock) || 0);
  if (stock === 0) return 0;

  const cantPorToma = Math.max(1, parseInt(medicamento.cantidadPorToma, 10) || 1);
  const mapaTomasDia = { '6_dia': 6, '4_dia': 4, '3_dia': 3, '2_dia': 2, '1_dia': 1 };

  let consumoDiarioPromedio = cantPorToma;
  const tipo = medicamento.tipoFrecuencia || 'diario';
  if (tipo === 'diario') {
    const tomas = mapaTomasDia[medicamento.pauta]
      || (medicamento.frecuenciaHoras ? Math.max(1, Math.round(24 / Number(medicamento.frecuenciaHoras))) : 1);
    consumoDiarioPromedio = tomas * cantPorToma;
  } else if (tipo === 'dias_semana') {
    const dias = Array.isArray(medicamento.diasSemana) && medicamento.diasSemana.length > 0 ? medicamento.diasSemana.length : 1;
    consumoDiarioPromedio = (dias / 7) * cantPorToma;
  } else if (tipo === 'semanal') {
    consumoDiarioPromedio = cantPorToma / 7;
  } else if (tipo === 'quincenal') {
    consumoDiarioPromedio = cantPorToma / 15;
  } else if (tipo === 'mensual') {
    consumoDiarioPromedio = cantPorToma / 30;
  }

  return Math.max(0, Math.floor(stock / Math.max(0.01, consumoDiarioPromedio)));
}

/**
 * Devuelve los días restantes de un tratamiento temporal con fechaFin, o null si es continuo/finalizado.
 */
export function diasRestantesTratamiento(medicamento, hoy = new Date()) {
  if (!medicamento?.fechaFin) return null;
  const hoyStr = formatearFechaLocalISO(hoy);
  if (hoyStr > medicamento.fechaFin) return null;
  const [a1, m1, d1] = hoyStr.split('-').map(Number);
  const [a2, m2, d2] = medicamento.fechaFin.split('-').map(Number);
  const msPorDia = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.round((new Date(a2, m2 - 1, d2) - new Date(a1, m1 - 1, d1)) / msPorDia));
}
