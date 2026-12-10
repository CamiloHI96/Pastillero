/**
 * Cálculos puros para agrupar historial por fecha local, faltantes y resumen semanal.
 */
import { formatearFechaLocalISO, calcularTomasDelDia, formatearFechaES } from './timeUtils.js';
import { calcularTomasPendientesDia } from './adherenciaUtils.js';
import { normalizarTexto } from './archivoUtils.js';

export function agruparHistorialFiltrado({
  historial = [],
  medicamentos = [],
  filtroMedId = 'todos',
  filtroRango = 'hoy',
  busqueda = '',
  diaSeleccionado = null,
  hoyStr,
  ayerStr,
  ayerDate
}) {
  const [ah, mh, dh] = hoyStr.split('-').map(Number);
  const hoyInicioMs = new Date(ah, mh - 1, dh, 0, 0, 0).getTime();
  const semanaAtrasMs = hoyInicioMs - 6 * 24 * 60 * 60 * 1000;
  const termino = normalizarTexto(busqueda);

  const filtrado = historial.filter(h => {
    if (filtroMedId !== 'todos' && String(h.medicamentoId) !== filtroMedId) return false;
    if (filtroRango !== 'todos') {
      const ts = new Date(h.horaTomada || 0).getTime();
      if (filtroRango === 'hoy' && ts < hoyInicioMs) return false;
      if (filtroRango === 'semana' && ts < semanaAtrasMs) return false;
    }
    if (termino && !normalizarTexto(h.medicamentoNombre || '').includes(termino)) return false;
    return true;
  });

  const ordenado = [...filtrado].sort(
    (a, b) => new Date(b.horaTomada || 0).getTime() - new Date(a.horaTomada || 0).getTime()
  );

  const grupos = {};
  ordenado.forEach(item => {
    const fechaObj = new Date(item.horaTomada || Date.now());
    const fechaClave = !isNaN(fechaObj.getTime()) ? formatearFechaLocalISO(fechaObj) : 'fecha_desconocida';
    if (!grupos[fechaClave]) grupos[fechaClave] = [];
    grupos[fechaClave].push(item);
  });

  if (diaSeleccionado) {
    return { gruposPorDia: grupos, diasClavesOrdenadas: [diaSeleccionado] };
  }

  const claves = new Set(Object.keys(grupos));
  if (!busqueda && filtroMedId === 'todos') {
    if (medicamentos.some(m => m.activo)) claves.add(hoyStr);
    if (filtroRango !== 'hoy') {
      const faltAyer = calcularTomasPendientesDia(medicamentos, historial, ayerDate);
      if (faltAyer.length > 0) claves.add(ayerStr);
    }
  }

  return {
    gruposPorDia: grupos,
    diasClavesOrdenadas: Array.from(claves).sort((a, b) => b.localeCompare(a))
  };
}

export function calcularFaltantesPorDia({
  diasVisibles = [],
  hoyStr,
  medicamentos = [],
  historial = [],
  filtroMedId = 'todos',
  busqueda = '',
  ahora = new Date()
}) {
  const mapa = {};
  const termino = normalizarTexto(busqueda);
  for (const fechaClave of diasVisibles) {
    if (fechaClave > hoyStr || fechaClave === 'fecha_desconocida') continue;
    const [a, m, d] = fechaClave.split('-').map(Number);
    if (!a || !m || !d) continue;
    let lista = calcularTomasPendientesDia(medicamentos, historial, new Date(a, m - 1, d, 12, 0, 0), {
      soloVencidasHasta: fechaClave === hoyStr ? ahora : null
    });
    if (filtroMedId !== 'todos') {
      lista = lista.filter(f => String(f.medicamento.id) === filtroMedId);
    }
    if (termino) {
      lista = lista.filter(f => normalizarTexto(f.medicamento.nombre || '').includes(termino));
    }
    mapa[fechaClave] = lista;
  }
  return mapa;
}

export function construirResumenSemanaHistorial(medicamentos = [], historial = [], hoyDate = new Date()) {
  const hoyClave = formatearFechaLocalISO(hoyDate);
  const diaSemanaActual = hoyDate.getDay();
  const offsetALunes = diaSemanaActual === 0 ? 6 : diaSemanaActual - 1;
  const etiquetasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  return Array.from({ length: 7 }, (_, idx) => {
    const fecha = new Date(hoyDate.getFullYear(), hoyDate.getMonth(), hoyDate.getDate() - offsetALunes + idx, 12, 0, 0);
    const clave = formatearFechaLocalISO(fecha);
    const esHoy = clave === hoyClave;
    const esFuturo = clave > hoyClave;
    const esperadas = medicamentos
      .filter(m => m.activo)
      .reduce((acc, med) => acc + calcularTomasDelDia(med, fecha).length, 0);
    const tomadas = historial.filter(h => {
      if (h.estado !== 'tomado' || !h.horaTomada) return false;
      const d = new Date(h.horaTomada);
      return !isNaN(d.getTime()) && formatearFechaLocalISO(d) === clave;
    }).length;
    return { clave, letra: etiquetasSemana[idx], diaMes: fecha.getDate(), esperadas, tomadas, esHoy, esFuturo };
  });
}

export function obtenerEtiquetaDiaHistorial(fechaClave, hoyStr, ayerStr, hoyDateRef, ayerDate) {
  if (fechaClave === hoyStr) {
    return { titulo: 'Hoy', subtitulo: formatearFechaES(hoyDateRef), esHoy: true };
  }
  if (fechaClave === ayerStr) {
    return { titulo: 'Ayer', subtitulo: formatearFechaES(ayerDate), esAyer: true };
  }
  if (fechaClave === 'fecha_desconocida') {
    return { titulo: 'Otras Tomas', subtitulo: 'Sin fecha registrada' };
  }
  const [anio, mes, dia] = fechaClave.split('-').map(Number);
  const d = new Date(anio, mes - 1, dia);
  return {
    titulo: formatearFechaES(d, { weekday: 'long', day: 'numeric', month: 'short' }),
    subtitulo: formatearFechaES(d, { year: 'numeric' })
  };
}
