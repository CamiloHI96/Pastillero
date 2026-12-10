/**
 * Mapeadores y sentencias SQL de SQLite para mantener sqliteStorage.js modular.
 */

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS paciente (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nombre TEXT,
  apellido TEXT,
  fecha_nacimiento TEXT,
  tipo_sangre TEXT,
  alergias TEXT,
  contacto_emergencia_nombre TEXT,
  contacto_emergencia_telefono TEXT,
  proteccion_pin INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS medicamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  nombre_normalizado TEXT NOT NULL,
  dosis TEXT,
  cantidad_por_toma INTEGER DEFAULT 1,
  tipo_formato TEXT DEFAULT 'pastilla',
  tipo_frecuencia TEXT DEFAULT 'diario',
  pauta TEXT DEFAULT '1_dia',
  frecuencia_horas INTEGER DEFAULT 24,
  dias_semana_json TEXT,
  fecha_inicio_ciclo TEXT,
  dia_mes INTEGER,
  duracion_dias INTEGER,
  fecha_fin TEXT,
  horas_programadas_json TEXT,
  bloques_horarios_json TEXT,
  horas_sugeridas_json TEXT,
  stock INTEGER DEFAULT 0,
  proposito TEXT,
  indicacion_toma TEXT,
  motivo_orden TEXT,
  activo INTEGER DEFAULT 1,
  es_ejemplo_demo INTEGER DEFAULT 0,
  creado_en TEXT
);

CREATE TABLE IF NOT EXISTS historial (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  medicamento_id INTEGER NOT NULL,
  medicamento_nombre TEXT,
  hora_programada TEXT NOT NULL,
  hora_tomada TEXT NOT NULL,
  estado TEXT NOT NULL,
  cantidad_descontada INTEGER DEFAULT 1,
  UNIQUE(medicamento_id, hora_programada)
);

CREATE INDEX IF NOT EXISTS idx_historial_hora_tomada ON historial(hora_tomada);
CREATE INDEX IF NOT EXISTS idx_med_activo_norm ON medicamentos(activo, nombre_normalizado);
`;

export const SQL_INSERT_MED_SIN_ID = `INSERT INTO medicamentos (
  nombre, nombre_normalizado, dosis, cantidad_por_toma, tipo_formato, tipo_frecuencia,
  pauta, frecuencia_horas, dias_semana_json, fecha_inicio_ciclo, dia_mes, duracion_dias,
  fecha_fin, horas_programadas_json, bloques_horarios_json, horas_sugeridas_json,
  stock, proposito, indicacion_toma, motivo_orden, activo, es_ejemplo_demo, creado_en
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

export const SQL_INSERT_MED_CON_ID = `INSERT INTO medicamentos (
  id, nombre, nombre_normalizado, dosis, cantidad_por_toma, tipo_formato, tipo_frecuencia,
  pauta, frecuencia_horas, dias_semana_json, fecha_inicio_ciclo, dia_mes, duracion_dias,
  fecha_fin, horas_programadas_json, bloques_horarios_json, horas_sugeridas_json,
  stock, proposito, indicacion_toma, motivo_orden, activo, es_ejemplo_demo, creado_en
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function parseJsonLista(texto) {
  if (!texto) return undefined;
  try {
    const parsed = JSON.parse(texto);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function mapPacienteDesdeFila(r) {
  if (!r) return null;
  return {
    id: r.id,
    nombre: r.nombre || '',
    apellido: r.apellido || '',
    fechaNacimiento: r.fecha_nacimiento || '',
    tipoSangre: r.tipo_sangre || 'O+',
    alergias: r.alergias || '',
    contactoEmergenciaNombre: r.contacto_emergencia_nombre || '',
    contactoEmergenciaTelefono: r.contacto_emergencia_telefono || '',
    proteccionPin: Boolean(r.proteccion_pin)
  };
}

export function mapMedDesdeFila(r) {
  return {
    id: r.id,
    nombre: r.nombre,
    nombreNormalizado: r.nombre_normalizado,
    dosis: r.dosis || '',
    cantidadPorToma: Number(r.cantidad_por_toma) || 1,
    tipoFormato: r.tipo_formato || 'pastilla',
    tipoFrecuencia: r.tipo_frecuencia || 'diario',
    pauta: r.pauta || '1_dia',
    frecuenciaHoras: Number(r.frecuencia_horas) || 24,
    diasSemana: parseJsonLista(r.dias_semana_json),
    fechaInicioCiclo: r.fecha_inicio_ciclo || undefined,
    diaMes: r.dia_mes != null ? Number(r.dia_mes) : undefined,
    duracionDias: r.duracion_dias != null ? Number(r.duracion_dias) : undefined,
    fechaFin: r.fecha_fin || undefined,
    horasProgramadas: parseJsonLista(r.horas_programadas_json),
    bloquesHorarios: parseJsonLista(r.bloques_horarios_json),
    horasSugeridas: parseJsonLista(r.horas_sugeridas_json),
    stock: Number(r.stock) || 0,
    proposito: r.proposito || '',
    indicacionToma: r.indicacion_toma || '',
    motivoOrden: r.motivo_orden || '',
    activo: Boolean(r.activo),
    esEjemploDemo: Boolean(r.es_ejemplo_demo),
    creadoEn: r.creado_en || ''
  };
}

export function mapHistorialDesdeFila(r) {
  return {
    id: r.id,
    medicamentoId: Number(r.medicamento_id),
    medicamentoNombre: r.medicamento_nombre || '',
    horaProgramada: r.hora_programada,
    horaTomada: r.hora_tomada,
    estado: r.estado,
    cantidadDescontada: r.estado === 'tomado' ? (Number(r.cantidad_descontada) || 1) : (Number(r.cantidad_descontada) || 0)
  };
}

export function valoresInsertMedicamento(m, incluirId = false) {
  const base = [
    m.nombre || 'Medicamento',
    m.nombreNormalizado || '',
    m.dosis || '',
    Math.max(1, Number(m.cantidadPorToma) || 1),
    m.tipoFormato || 'pastilla',
    m.tipoFrecuencia || 'diario',
    m.pauta || '1_dia',
    Number(m.frecuenciaHoras) || 24,
    Array.isArray(m.diasSemana) ? JSON.stringify(m.diasSemana) : null,
    m.fechaInicioCiclo || null,
    m.diaMes != null ? Number(m.diaMes) : null,
    m.duracionDias != null ? Number(m.duracionDias) : null,
    m.fechaFin || null,
    Array.isArray(m.horasProgramadas) ? JSON.stringify(m.horasProgramadas) : null,
    Array.isArray(m.bloquesHorarios) ? JSON.stringify(m.bloquesHorarios) : null,
    Array.isArray(m.horasSugeridas) ? JSON.stringify(m.horasSugeridas) : null,
    Math.max(0, Number(m.stock) || 0),
    m.proposito || '',
    m.indicacionToma || '',
    m.motivoOrden || '',
    m.activo === false ? 0 : 1,
    m.esEjemploDemo ? 1 : 0,
    m.creadoEn || new Date().toISOString()
  ];
  return incluirId ? [m.id, ...base] : base;
}

/**
 * Normaliza una fila de historial para inserción SQLite preservando 0 unidades en registros no tomados.
 */
export function valoresInsertHistorialBackup(h, nowIso = new Date().toISOString()) {
  const estado = h?.estado || 'tomado';
  const cantFinal = estado === 'tomado' ? Math.max(1, Number(h?.cantidadDescontada) || 1) : 0;
  return [
    Number(h?.medicamentoId) || 0,
    h?.medicamentoNombre || '',
    String(h?.horaProgramada || ''),
    String(h?.horaTomada || nowIso),
    estado,
    cantFinal
  ];
}
