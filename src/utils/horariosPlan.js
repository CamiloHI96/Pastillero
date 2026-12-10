/**
 * Utilidades para planificación de tomas por franjas del día, exportación/importación IA sin datos personales
 * y detección automática de choques horarios entre fármacos de cualquier frecuencia.
 */
import { normalizarTexto, limpiarProposito } from './archivoUtils.js';
import { obtenerTextoFrecuencia } from './timeUtils.js';
import { auditarConflictosPlanIA as auditarConflictosBase } from './auditorHorariosIA.js';

export const HORAS_DEFECTO_PAUTA = {
  '1_dia': ['08:00'],
  '2_dia': ['08:00', '20:00'],
  '3_dia': ['08:00', '14:00', '20:00'],
  '4_dia': ['06:00', '12:00', '18:00', '22:00'],
  '6_dia': ['06:00', '10:00', '14:00', '18:00', '22:00', '02:00']
};

/**
 * Devuelve horas HH:mm por defecto según tipo de frecuencia y pauta diaria.
 */
export function obtenerHorasPorDefecto(tipoFrecuencia = 'diario', pauta = '1_dia') {
  if (tipoFrecuencia && tipoFrecuencia !== 'diario') return ['08:00'];
  return [...(HORAS_DEFECTO_PAUTA[pauta] || HORAS_DEFECTO_PAUTA['1_dia'])];
}

/**
 * Ajusta una lista de horas conservando las elegidas por el usuario al cambiar la pauta.
 */
export function ajustarHorasSegunPauta(horasActuales = [], tipoFrecuencia = 'diario', pauta = '1_dia') {
  const base = obtenerHorasPorDefecto(tipoFrecuencia, pauta);
  return base.map((horaDef, idx) => {
    const candidata = String(horasActuales?.[idx] || '').trim();
    return /^([01]?\d|2[0-3]):([0-5]\d)$/.test(candidata)
      ? candidata.padStart(5, '0')
      : horaDef;
  });
}

/**
 * Deduce el ID de franja del día a partir de una hora "HH:mm".
 */
export function franjaDesdeHoraHHMM(horaStr) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(horaStr || '').trim());
  if (!m) return 'durante_dia';
  const hh = Number(m[1]);
  if (hh < 7) return 'ayunas';
  if (hh < 11) return 'manana';
  if (hh < 14) return 'mediodia';
  if (hh < 18) return 'tarde';
  return 'noche';
}

/**
 * Calcula si una toma programada hoy ya superó su hora + margen (por defecto 15 min).
 */
export function calcularAtrasoToma(horaSugerida, ahora = new Date(), margenMin = 15) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(horaSugerida || '').trim());
  if (!m) return null;
  const minProgramados = Number(m[1]) * 60 + Number(m[2]);
  const minActuales = ahora.getHours() * 60 + ahora.getMinutes();
  const diff = minActuales - minProgramados;
  if (diff <= margenMin) return null;
  const horas = Math.floor(diff / 60);
  const mins = diff % 60;
  const textoAtraso = horas > 0
    ? `Atrasada ${horas}h${mins > 0 ? ` ${mins}m` : ''}`
    : `Atrasada ${mins} min`;
  return { minutosAtraso: diff, textoAtraso };
}

export const FRANJAS_DIA = [
  { id: 'ayunas', label: 'En ayunas', sub: 'Al despertar · Antes del desayuno', emoji: '🌅', orden: 1 },
  { id: 'manana', label: 'Mañana', sub: 'En la mañana · Con el desayuno', emoji: '☀️', orden: 2 },
  { id: 'mediodia', label: 'Mediodía', sub: 'Al mediodía · Con el almuerzo', emoji: '🌤️', orden: 3 },
  { id: 'tarde', label: 'Tarde', sub: 'En la tarde · Media tarde', emoji: '🌆', orden: 4 },
  { id: 'noche', label: 'Noche', sub: 'En la noche · Antes de dormir', emoji: '🌙', orden: 5 },
  { id: 'durante_dia', label: 'Durante el día', sub: 'Horario flexible durante el día', emoji: '💊', orden: 6 }
];

export const FRANJAS_MAPA = Object.fromEntries(FRANJAS_DIA.map(f => [f.id, f]));

/**
 * Audita posibles choques horarios y rangos usando las etiquetas oficiales de FRANJAS_MAPA.
 */
export function auditarConflictosPlanIA(coincidencias = []) {
  return auditarConflictosBase(coincidencias, FRANJAS_MAPA, formatearHora12h);
}

/**
 * Convierte horas en formato 24h ("08:00", "18:30") a formato legible 12h ("8:00 a. m.", "6:30 p. m.").
 */
export function formatearHora12h(horaStr) {
  const texto = String(horaStr || '').trim();
  if (!texto) return '';
  const match = texto.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return texto;
  const h24 = parseInt(match[1], 10);
  const mins = match[2];
  if (Number.isNaN(h24) || h24 < 0 || h24 > 23) return texto;
  const periodo = h24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${periodo}`;
}

/**
 * Normaliza un nombre de franja (acepta tildes, espacios o mayúsculas) a su ID oficial.
 */
export function normalizarFranjaId(valor) {
  const limpio = normalizarTexto(String(valor || ''));
  if (!limpio) return 'durante_dia';
  if (limpio.includes('ayuna') || limpio.includes('despertar')) return 'ayunas';
  if (limpio.includes('manana') || limpio.includes('desayuno')) return 'manana';
  if (limpio.includes('mediodia') || limpio.includes('medio dia') || limpio.includes('almuerzo')) return 'mediodia';
  if (limpio.includes('tarde') || limpio.includes('merienda')) return 'tarde';
  if (limpio.includes('noche') || limpio.includes('dormir') || limpio.includes('cena')) return 'noche';
  return 'durante_dia';
}

/**
 * Determina la franja actual según la hora local del dispositivo.
 */
export function obtenerFranjaActualPorHora(fecha = new Date()) {
  const h = fecha.getHours();
  if (h < 7) return 'ayunas';
  if (h < 11) return 'manana';
  if (h < 14) return 'mediodia';
  if (h < 18) return 'tarde';
  return 'noche';
}

function obtenerVecesAlDiaEstimadas(med) {
  const mapa = { '1_dia': 1, '2_dia': 2, '3_dia': 3, '4_dia': 4, '6_dia': 6 };
  if (!med?.tipoFrecuencia || med.tipoFrecuencia === 'diario') {
    return mapa[med?.pauta] || (med?.frecuenciaHoras ? Math.max(1, Math.round(24 / Number(med.frecuenciaHoras))) : 1);
  }
  return 1;
}

/**
 * Genera el JSON exportable con SOLO medicamentos (cero datos personales, PIN o historial) y prompt con auto-auditoría.
 */
export function exportarPlanMedicamentosParaIA(medicamentos = []) {
  const activos = medicamentos.filter(m => m && m.activo !== false);
  return {
    tipo: 'pastillero_plan_medicamentos_v1',
    aviso_clinico: 'Esta guía es solo de organización práctica diaria. No cambia dosis ni reemplaza indicaciones médicas.',
    privacidad: 'Archivo libre de datos personales, PIN, historial o identificación del paciente.',
    prompt_para_ia: [
      'Rol: Asistente farmacéutico organizador (prohibido cambiar dosis en mg o reemplazar al médico).',
      'Objetivo: Organizar TODOS los medicamentos del día evitando tomar muchos juntos y explicarlo en lenguaje cotidiano, muy claro, cercano y fácil de entender para cualquier adulto (sin tecnicismos médicos como "betabloqueador", "inmunomodulador" o "hematológico"), sin importar si la frecuencia es diaria, cada X días, semanal, quincenal o mensual.',
      'Reglas obligatorias:',
      '1) ENUM ESTRICTO en "bloquesHorarios": usa SOLO ["ayunas", "manana", "mediodia", "tarde", "noche"]. PROHIBIDO inventar palabras como "desayuno", "almuerzo" o usar tildes.',
      '2) Cantidades exactas y frecuencias: "bloquesHorarios" y "horasSugeridas" deben tener exactamente tantos elementos como indique "vecesAlDia" (repite franjas si vecesAlDia > 5) y conserva intacto el entero "cantidadPorToma" de entrada. Para fármacos no diarios (días fijos, semanal, quincenal, mensual), revisa "frecuenciaDetalle" y ubícalos pensando en el día que coinciden con los diarios.',
      '3) Algoritmo universal de todo el día y CERO choques: revisa TODOS los pares del listado (ayunas, manana, mediodia, tarde y noche). Rangos obligatorios para horasSugeridas[i] ("HH:MM" 24h) según bloquesHorarios[i]: ayunas (06:00-07:00, uso exclusivo del fármaco más crítico con estómago vacío como tiroides, protector gástrico o bifosfonato), manana (07:30-10:30, fármacos que activan, quitan el sueño, aumentan la orina o acompañan el desayuno), mediodia (12:00-14:00, fármacos con comida/almuerzo o que irritan el estómago), tarde (15:30-17:45, minerales como hierro/calcio/zinc/magnesio entre comidas, segunda toma de diuréticos —NUNCA en noche— y refuerzos), noche (19:30-22:00, fármacos que dan sueño, relajan o trabajan mejor nocturnos). REGLA ANTI-CHOQUE: si dos medicamentos compiten en absorción o uno indica separar N horas (ej. >= 2h de lácteos, café, antiácidos, protectores gástricos o calcio), PROHIBIDO dejarlos a menos de N horas reales (|hora_B - hora_A| >= N*60 min) y PROHIBIDO ubicar un mineral o antibiótico incompatible en "ayunas" si ya existe otro fármaco en ayunas o si el desayuno es antes de 2h: muévelo a "tarde" u otra franja segura. Escalona 15-30 min cuando varios coincidan en la misma franja.',
      '4) Salida JSON estricta con AUTO-AUDITORÍA PREVIA: responde ÚNICAMENTE con un objeto JSON válido que empiece en { y termine en }, sin texto fuera del JSON. Genera PRIMERO la clave "auditoria_ia": {"interacciones_todo_el_dia": [lista breve y fácil de entender de choques evitados en todo el día y frecuencias especiales], "chequeo_reglas_app": "confirmación de enum válido, longitudes == vecesAlDia, cantidadPorToma intacto, horas dentro de rango y >=2h entre incompatibles"}, y DESPUÉS la clave "medicamentos" con cada objeto en este orden: "idLocal" (sin alterar), "nombre" (original), "proposito" (<= 60 chars en palabras sencillas, ej. "Controla la presión y cuida el corazón"), "cantidadPorToma" (entero >= 1 igual al de entrada), "motivoOrden" (<= 120 chars claros explicando por qué esa hora funciona mejor), "bloquesHorarios" (array enum), "horasSugeridas" (array "HH:MM" 24h), "indicacionToma" (<= 125 chars en español natural con tildes y eñe correctas: "Tómala", "mañana", "estómago", "después". Nunca comprimas dos ideas en algo raro como "desayunas para dormir mejor"; usa la fórmula clara "Tómala con [agua/comida] [cuándo] para [beneficio] y evitar [molestia/horario]". Ejemplos guía: "Tómala con un vaso de agua al despertar, 30 min antes de desayunar, para que haga buen efecto", "Tómala con agua mientras desayunas para cuidar tu estómago y evitar que te quite el sueño en la noche", "Tómala con agua a media tarde, lejos de lácteos o protectores gástricos, para absorberla mejor", "Tómala con agua antes de acostarte porque trabaja mejor de noche mientras descansas".).'
    ].join(' '),
    medicamentos: activos.map(m => ({
      idLocal: m.id,
      nombre: m.nombre,
      dosis: m.dosis || '',
      tipoFrecuencia: m.tipoFrecuencia || 'diario',
      frecuenciaDetalle: obtenerTextoFrecuencia(m),
      vecesAlDia: obtenerVecesAlDiaEstimadas(m),
      cantidadPorToma: Math.max(1, Number(m.cantidadPorToma) || 1),
      proposito: limpiarProposito(m.proposito)
    }))
  };
}

/**
 * Extrae, valida y audita la respuesta JSON de la IA (soporta bloques ```json) emparejando con medicamentos activos.
 */
export function parsearYValidarPlanIA(entrada, medicamentosActivos = []) {
  let obj = entrada;
  if (typeof entrada === 'string') {
    const limpio = entrada.trim();
    const matchFence = limpio.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const jsonTexto = matchFence ? matchFence[1].trim() : limpio;
    const inicioLlave = jsonTexto.indexOf('{');
    const inicioCorchete = jsonTexto.indexOf('[');
    let recorte = jsonTexto;
    if (inicioLlave !== -1 && (inicioCorchete === -1 || inicioLlave < inicioCorchete)) {
      recorte = jsonTexto.slice(inicioLlave, jsonTexto.lastIndexOf('}') + 1);
    } else if (inicioCorchete !== -1) {
      recorte = jsonTexto.slice(inicioCorchete, jsonTexto.lastIndexOf(']') + 1);
    }
    obj = JSON.parse(recorte);
  }

  const lista = Array.isArray(obj) ? obj : obj?.medicamentos;
  if (!Array.isArray(lista) || lista.length === 0) {
    throw new Error('El JSON debe incluir la lista "medicamentos" con sus horarios sugeridos.');
  }

  const coincidencias = [];
  const ignorados = [];

  lista.forEach((item) => {
    const med = medicamentosActivos.find(
      m => (item.idLocal != null && Number(item.idLocal) === Number(m.id)) ||
           (item.nombre && normalizarTexto(item.nombre) === normalizarTexto(m.nombre))
    );
    if (!med) {
      ignorados.push(item?.nombre || `ID ${item?.idLocal ?? '?'}`);
      return;
    }

    const bloquesRaw = Array.isArray(item.bloquesHorarios) && item.bloquesHorarios.length > 0
      ? item.bloquesHorarios.slice(0, 8)
      : item.franja ? [item.franja] : ['manana'];
    const propositoRaw = limpiarProposito(
      item.proposito || item.usoClinico || item.uso || item.paraQueEs || item.paraQueSirve || ''
    ).slice(0, 100);
    const cantRaw = Number(item.cantidadPorToma);
    const cantidadPorToma = Number.isInteger(cantRaw) && cantRaw >= 1 && cantRaw <= 20
      ? cantRaw
      : Math.max(1, Number(med.cantidadPorToma) || 1);

    coincidencias.push({
      id: med.id,
      nombre: med.nombre,
      proposito: propositoRaw,
      cantidadPorToma,
      bloquesHorarios: bloquesRaw.map(normalizarFranjaId),
      horasSugeridas: Array.isArray(item.horasSugeridas)
        ? item.horasSugeridas.slice(0, 8).map(h => {
            const limpia = String(h || '').trim();
            return /^\d{1,2}:\d{2}$/.test(limpia) ? limpia.padStart(5, '0') : '';
          })
        : [],
      indicacionToma: String(item.indicacionToma || '')
        .trim()
        .replace(/\bmanana\b/gi, (m) => (m[0] === 'M' ? 'Mañana' : 'mañana'))
        .replace(/\bTomala\b/g, 'Tómala')
        .replace(/\btomala\b/g, 'tómala')
        .replace(/\bestomago\b/gi, 'estómago')
        .replace(/\bdespues\b/gi, 'después')
        .slice(0, 140),
      motivoOrden: String(item.motivoOrden || '').trim().slice(0, 180)
    });
  });

  if (coincidencias.length === 0) {
    throw new Error('Ningún medicamento del JSON coincide con tus tratamientos activos actuales.');
  }

  const aud = obj && !Array.isArray(obj) ? (obj.auditoria_ia || obj.revision_interacciones) : null;
  const auditoriaIA = aud
    ? {
        notas: Array.isArray(aud)
          ? aud.map(String)
          : Array.isArray(aud.interacciones_todo_el_dia)
          ? aud.interacciones_todo_el_dia.map(String)
          : [],
        chequeo: typeof aud === 'object' && !Array.isArray(aud) ? String(aud.chequeo_reglas_app || '') : ''
      }
    : null;

  return {
    coincidencias,
    ignorados,
    auditoriaIA,
    alertas: auditarConflictosPlanIA(coincidencias)
  };
}

/**
 * Agrupa las tomas del día por franja horaria conservando el orden clínico del día.
 */
export function agruparTomasPorFranja(gruposMedicamentos = []) {
  const buckets = new Map();

  gruposMedicamentos.forEach(({ medicamento: med, tomas }) => {
    const bloques = Array.isArray(med.bloquesHorarios) ? med.bloquesHorarios : [];
    const horas = Array.isArray(med.horasSugeridas) ? med.horasSugeridas : [];

    tomas.forEach((toma, idx) => {
      const franjaId = bloques[idx] ? normalizarFranjaId(bloques[idx]) : (bloques[0] ? normalizarFranjaId(bloques[0]) : 'durante_dia');
      const horaSugerida = horas[idx] || horas[0] || '';
      if (!buckets.has(franjaId)) buckets.set(franjaId, []);
      buckets.get(franjaId).push({
        toma,
        medicamento: med,
        idxEnMed: idx,
        totalMed: tomas.length,
        horaSugerida
      });
    });
  });

  return FRANJAS_DIA
    .filter(f => buckets.has(f.id))
    .map(f => ({
      ...f,
      items: buckets.get(f.id).sort((a, b) => {
        const ha = a.horaSugerida || '99:99';
        const hb = b.horaSugerida || '99:99';
        if (ha !== hb) return ha.localeCompare(hb);
        return (a.medicamento.nombre || '').localeCompare(b.medicamento.nombre || '');
      })
    }));
}
