/**
 * Motor SQLite interno cifrado (SQLCipher vía @capacitor-community/sqlite) para Android e iOS.
 * La clave de cifrado se genera aleatoriamente por dispositivo y se custodia en Keystore/Keychain nativo.
 */
import { CapacitorSQLite } from '@capacitor-community/sqlite';

const DB_NAME = 'pastillero_db';

const SCHEMA_SQL = `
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

let conexionListaPromise = null;

function parseJsonLista(texto) {
  if (!texto) return undefined;
  try {
    const parsed = JSON.parse(texto);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function mapPacienteDesdeFila(r) {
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

function mapMedDesdeFila(r) {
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

function mapHistorialDesdeFila(r) {
  return {
    id: r.id,
    medicamentoId: Number(r.medicamento_id),
    medicamentoNombre: r.medicamento_nombre || '',
    horaProgramada: r.hora_programada,
    horaTomada: r.hora_tomada,
    estado: r.estado,
    cantidadDescontada: Number(r.cantidad_descontada) || 1
  };
}

function generarClaveAleatoriaHex() {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

async function asegurarConexion() {
  if (!conexionListaPromise) {
    conexionListaPromise = (async () => {
      const secretState = await CapacitorSQLite.isSecretStored();
      if (!secretState?.result) {
        await CapacitorSQLite.setEncryptionSecret({ passphrase: generarClaveAleatoriaHex() });
      }
      try {
        await CapacitorSQLite.createConnection({
          database: DB_NAME,
          version: 1,
          encrypted: true,
          mode: 'secret',
          readonly: false
        });
      } catch (err) {
        if (!String(err?.message || '').toLowerCase().includes('already exists')) {
          throw err;
        }
      }
      const openState = await CapacitorSQLite.isDBOpen({ database: DB_NAME, readonly: false })
        .catch(() => ({ result: false }));
      if (!openState?.result) {
        await CapacitorSQLite.open({ database: DB_NAME, readonly: false });
      }
      await CapacitorSQLite.execute({ database: DB_NAME, statements: SCHEMA_SQL, transaction: true });
    })().catch((err) => {
      conexionListaPromise = null;
      throw err;
    });
  }
  await conexionListaPromise;
}

async function query(statement, values = []) {
  await asegurarConexion();
  const res = await CapacitorSQLite.query({ database: DB_NAME, statement, values });
  return res?.values || [];
}

async function run(statement, values = [], transaction = true) {
  await asegurarConexion();
  return CapacitorSQLite.run({ database: DB_NAME, statement, values, transaction });
}

async function conTransaccion(fn) {
  await asegurarConexion();
  await CapacitorSQLite.beginTransaction({ database: DB_NAME });
  try {
    const res = await fn();
    await CapacitorSQLite.commitTransaction({ database: DB_NAME });
    return res;
  } catch (err) {
    await CapacitorSQLite.rollbackTransaction({ database: DB_NAME }).catch(() => {});
    throw err;
  }
}

function valoresInsertMedicamento(m, incluirId = false) {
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

const SQL_INSERT_MED_SIN_ID = `INSERT INTO medicamentos (
  nombre, nombre_normalizado, dosis, cantidad_por_toma, tipo_formato, tipo_frecuencia,
  pauta, frecuencia_horas, dias_semana_json, fecha_inicio_ciclo, dia_mes, duracion_dias,
  fecha_fin, horas_programadas_json, bloques_horarios_json, horas_sugeridas_json,
  stock, proposito, indicacion_toma, motivo_orden, activo, es_ejemplo_demo, creado_en
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const SQL_INSERT_MED_CON_ID = `INSERT INTO medicamentos (
  id, nombre, nombre_normalizado, dosis, cantidad_por_toma, tipo_formato, tipo_frecuencia,
  pauta, frecuencia_horas, dias_semana_json, fecha_inicio_ciclo, dia_mes, duracion_dias,
  fecha_fin, horas_programadas_json, bloques_horarios_json, horas_sugeridas_json,
  stock, proposito, indicacion_toma, motivo_orden, activo, es_ejemplo_demo, creado_en
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

export const sqliteStorage = {
  async leerPaciente() {
    const filas = await query('SELECT * FROM paciente WHERE id = 1 LIMIT 1');
    return mapPacienteDesdeFila(filas[0]);
  },

  async guardarPaciente(p, transaction = true) {
    await run(
      `INSERT INTO paciente (id, nombre, apellido, fecha_nacimiento, tipo_sangre, alergias, contacto_emergencia_nombre, contacto_emergencia_telefono, proteccion_pin)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         nombre=excluded.nombre, apellido=excluded.apellido, fecha_nacimiento=excluded.fecha_nacimiento,
         tipo_sangre=excluded.tipo_sangre, alergias=excluded.alergias,
         contacto_emergencia_nombre=excluded.contacto_emergencia_nombre,
         contacto_emergencia_telefono=excluded.contacto_emergencia_telefono,
         proteccion_pin=excluded.proteccion_pin`,
      [
        p.nombre || '', p.apellido || '', p.fechaNacimiento || '', p.tipoSangre || 'O+',
        p.alergias || '', p.contactoEmergenciaNombre || '', p.contactoEmergenciaTelefono || '',
        p.proteccionPin ? 1 : 0
      ],
      transaction
    );
  },

  async listarMedicamentos() {
    const filas = await query('SELECT * FROM medicamentos ORDER BY id ASC');
    return filas.map(mapMedDesdeFila);
  },

  async obtenerMedicamento(id) {
    const filas = await query('SELECT * FROM medicamentos WHERE id = ? LIMIT 1', [id]);
    return filas[0] ? mapMedDesdeFila(filas[0]) : null;
  },

  async crearMedicamento(med) {
    const conId = Number.isInteger(med.id) && med.id > 0;
    const res = await run(
      conId ? SQL_INSERT_MED_CON_ID : SQL_INSERT_MED_SIN_ID,
      valoresInsertMedicamento(med, conId)
    );
    return conId ? med.id : res?.changes?.lastId;
  },

  async actualizarMedicamento(id, cambios) {
    const camposMap = {
      nombre: 'nombre',
      nombreNormalizado: 'nombre_normalizado',
      dosis: 'dosis',
      cantidadPorToma: 'cantidad_por_toma',
      tipoFormato: 'tipo_formato',
      tipoFrecuencia: 'tipo_frecuencia',
      pauta: 'pauta',
      frecuenciaHoras: 'frecuencia_horas',
      fechaInicioCiclo: 'fecha_inicio_ciclo',
      diaMes: 'dia_mes',
      duracionDias: 'duracion_dias',
      fechaFin: 'fecha_fin',
      stock: 'stock',
      proposito: 'proposito',
      indicacionToma: 'indicacion_toma',
      motivoOrden: 'motivo_orden',
      creadoEn: 'creado_en'
    };
    const jsonMap = {
      diasSemana: 'dias_semana_json',
      horasProgramadas: 'horas_programadas_json',
      bloquesHorarios: 'bloques_horarios_json',
      horasSugeridas: 'horas_sugeridas_json'
    };
    const sets = [];
    const vals = [];
    for (const [k, v] of Object.entries(cambios || {})) {
      if (camposMap[k]) {
        sets.push(`${camposMap[k]} = ?`);
        vals.push(v === undefined ? null : v);
      } else if (jsonMap[k]) {
        sets.push(`${jsonMap[k]} = ?`);
        vals.push(Array.isArray(v) ? JSON.stringify(v) : null);
      } else if (k === 'activo' || k === 'esEjemploDemo') {
        sets.push(`${k === 'activo' ? 'activo' : 'es_ejemplo_demo'} = ?`);
        vals.push(v ? 1 : 0);
      }
    }
    if (sets.length === 0) return;
    vals.push(id);
    await run(`UPDATE medicamentos SET ${sets.join(', ')} WHERE id = ?`, vals);
  },

  async eliminarMedicamento(id) {
    await run('DELETE FROM medicamentos WHERE id = ?', [id]);
  },

  async listarHistorial(limite = null) {
    const sql = limite
      ? 'SELECT * FROM historial ORDER BY id DESC LIMIT ?'
      : 'SELECT * FROM historial ORDER BY id DESC';
    const filas = await query(sql, limite ? [limite] : []);
    return filas.map(mapHistorialDesdeFila);
  },

  async contarHistorial() {
    const filas = await query('SELECT COUNT(*) AS total FROM historial');
    return Number(filas[0]?.total) || 0;
  },

  async registrarTomaTransaccion(toma, ahoraIso, cant) {
    await conTransaccion(async () => {
      await run(
        `INSERT INTO historial (medicamento_id, medicamento_nombre, hora_programada, hora_tomada, estado, cantidad_descontada)
         VALUES (?, ?, ?, ?, 'tomado', ?)
         ON CONFLICT(medicamento_id, hora_programada) DO UPDATE SET
           hora_tomada=excluded.hora_tomada, estado='tomado', cantidad_descontada=excluded.cantidad_descontada`,
        [toma.medicamento.id, toma.medicamento.nombre, toma.horaProgramadaId, ahoraIso, cant],
        false
      );
      await run(
        'UPDATE medicamentos SET stock = MAX(0, COALESCE(stock, 0) - ?) WHERE id = ?',
        [cant, toma.medicamento.id],
        false
      );
    });
  },

  async deshacerTomaTransaccion(registroHistorial, cantRestituir, debeRestituir) {
    await conTransaccion(async () => {
      if (debeRestituir && registroHistorial.medicamentoId) {
        await run(
          'UPDATE medicamentos SET stock = COALESCE(stock, 0) + ? WHERE id = ?',
          [cantRestituir, registroHistorial.medicamentoId],
          false
        );
      }
      await run('DELETE FROM historial WHERE id = ?', [registroHistorial.id], false);
    });
  },

  async vaciarHistorialConRestitucionTransaccion() {
    let total = 0;
    await conTransaccion(async () => {
      const filas = await query('SELECT * FROM historial');
      total = filas.length;
      const sumas = {};
      for (const h of filas) {
        if (h.estado === 'tomado' && h.medicamento_id) {
          sumas[h.medicamento_id] = (sumas[h.medicamento_id] || 0) + Math.max(1, Number(h.cantidad_descontada) || 1);
        }
      }
      for (const [medId, cant] of Object.entries(sumas)) {
        await run('UPDATE medicamentos SET stock = COALESCE(stock, 0) + ? WHERE id = ?', [cant, Number(medId)], false);
      }
      await run('DELETE FROM historial', [], false);
    });
    return total;
  },

  async depurarHistorialAnterior(corteIso) {
    const res = await run('DELETE FROM historial WHERE hora_tomada < ?', [corteIso]);
    return Number(res?.changes?.changes) || 0;
  },

  async restaurarTodo(datos) {
    await conTransaccion(async () => {
      await run('DELETE FROM historial', [], false);
      await run('DELETE FROM medicamentos', [], false);
      await run('DELETE FROM paciente', [], false);

      if (datos.paciente?.[0]) {
        await sqliteStorage.guardarPaciente(datos.paciente[0], false);
      }
      for (const med of datos.medicamentos || []) {
        const conId = Number.isInteger(med.id) && med.id > 0;
        await run(conId ? SQL_INSERT_MED_CON_ID : SQL_INSERT_MED_SIN_ID, valoresInsertMedicamento(med, conId), false);
      }
      for (const h of datos.historial || []) {
        await run(
          `INSERT INTO historial (medicamento_id, medicamento_nombre, hora_programada, hora_tomada, estado, cantidad_descontada)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(medicamento_id, hora_programada) DO UPDATE SET
             hora_tomada=excluded.hora_tomada, estado=excluded.estado, cantidad_descontada=excluded.cantidad_descontada`,
          [
            Number(h.medicamentoId) || 0, h.medicamentoNombre || '',
            String(h.horaProgramada || ''), String(h.horaTomada || new Date().toISOString()),
            h.estado || 'tomado', Math.max(1, Number(h.cantidadDescontada) || 1)
          ],
          false
        );
      }
    });
  },

  async limpiarTodo() {
    await conTransaccion(async () => {
      await run('DELETE FROM historial', [], false);
      await run('DELETE FROM medicamentos', [], false);
      await run('DELETE FROM paciente', [], false);
    });
  }
};
