/**
 * Auditoría universal de compatibilidad horaria (24h) entre fármacos importados desde IA.
 */
import { normalizarTexto } from './archivoUtils.js';

const RANGOS_FRANJAS_MIN = {
  ayunas: [360, 420],    // 06:00 - 07:00
  manana: [450, 630],    // 07:30 - 10:30
  mediodia: [720, 840],  // 12:00 - 14:00
  tarde: [930, 1065],    // 15:30 - 17:45
  noche: [1170, 1320]    // 19:30 - 22:00
};

const HORA_DEFECTO_FRANJA = {
  ayunas: '06:30',
  manana: '08:00',
  mediodia: '12:30',
  tarde: '16:00',
  noche: '20:30'
};

/**
 * Convierte "HH:MM" a minutos desde medianoche, o null si no es válido.
 */
function horaAMinutos(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

const esProtectorOTiroides = (n) => /(prazol|levotirox|tirox|alendronat|dronat)/.test(n);
const esMineral = (n) => /(hierro|ferros|fumarat|sulfato ferro|calcio|magnesio|zinc)/.test(n);
const esDiureticoOCorticoide = (n) => /(furosemid|espironolacton|hidroclorotiaz|prednison|prednisolon|dexametason)/.test(n);

/**
 * Audita posibles choques horarios, familias incompatibles y rangos fuera de franja en cualquier receta.
 */
export function auditarConflictosPlanIA(coincidencias = [], mapaFranjas = {}, formatear12h = (h) => h) {
  const alertas = [];
  const tomasPlanas = [];

  coincidencias.forEach((c) => {
    const nombreNorm = normalizarTexto(c.nombre);
    (c.bloquesHorarios || []).forEach((bloque, idx) => {
      const hora = c.horasSugeridas?.[idx] || '';
      tomasPlanas.push({
        idMed: c.id,
        nombre: c.nombre,
        nombreNorm,
        idx,
        bloque,
        hora,
        min: horaAMinutos(hora),
        indicacion: normalizarTexto(c.indicacionToma || '')
      });
    });
  });

  const hayProtectorAyunas = tomasPlanas.some(t => t.bloque === 'ayunas' && esProtectorOTiroides(t.nombreNorm));

  tomasPlanas.forEach((t) => {
    if (t.bloque === 'noche' && esDiureticoOCorticoide(t.nombreNorm)) {
      alertas.push({
        idMed: t.idMed,
        idx: t.idx,
        nombre: t.nombre,
        mensaje: `${t.nombre} suele afectar el descanso si se toma de noche. Conviene moverlo a Mañana.`,
        bloqueSugerido: 'manana',
        horaSugerida: '08:00'
      });
    }

    if (esMineral(t.nombreNorm)) {
      const choque = tomasPlanas.find(otro =>
        otro.idMed !== t.idMed &&
        esProtectorOTiroides(otro.nombreNorm) &&
        ((t.bloque === 'ayunas' && hayProtectorAyunas) ||
          (t.min !== null && otro.min !== null && Math.abs(t.min - otro.min) < 120))
      );
      if (choque) {
        alertas.push({
          idMed: t.idMed,
          idx: t.idx,
          nombre: t.nombre,
          mensaje: `${t.nombre} queda a menos de 2h de ${choque.nombre} (pierde absorción). Conviene pasarlo a Tarde (~4:00 p. m.).`,
          bloqueSugerido: 'tarde',
          horaSugerida: '16:00'
        });
      } else if (t.bloque === 'ayunas' && /(lacte|cafe|te\b|desayun|2\s*hora|2h)/.test(t.indicacion)) {
        alertas.push({
          idMed: t.idMed,
          idx: t.idx,
          nombre: t.nombre,
          mensaje: `${t.nombre} está en ayunas pero indica esperar 2h respecto a café/lácteos. Conviene moverlo a Tarde (~4:00 p. m.).`,
          bloqueSugerido: 'tarde',
          horaSugerida: '16:00'
        });
      }
    } else if (t.bloque === 'ayunas' && /separar\s*2\s*h|esperar\s*2\s*h/.test(t.indicacion)) {
      const otroAyunas = tomasPlanas.find(o => o.idMed !== t.idMed && o.bloque === 'ayunas' && t.min !== null && o.min !== null && Math.abs(t.min - o.min) < 120);
      if (otroAyunas) {
        alertas.push({
          idMed: t.idMed,
          idx: t.idx,
          nombre: t.nombre,
          mensaje: `${t.nombre} indica separar 2h pero comparte franja con ${otroAyunas.nombre}. Conviene moverlo a Tarde.`,
          bloqueSugerido: 'tarde',
          horaSugerida: '16:00'
        });
      }
    }

    const rango = RANGOS_FRANJAS_MIN[t.bloque];
    if (rango && t.min !== null && (t.min < rango[0] || t.min > rango[1])) {
      alertas.push({
        idMed: t.idMed,
        idx: t.idx,
        nombre: t.nombre,
        mensaje: `${t.nombre} tiene hora ${formatear12h(t.hora)}, fuera del rango típico de ${mapaFranjas[t.bloque]?.label || t.bloque}.`,
        bloqueSugerido: t.bloque,
        horaSugerida: HORA_DEFECTO_FRANJA[t.bloque] || '08:00'
      });
    }
  });

  return alertas;
}
