/**
 * Motor SQLite interno cifrado (SQLCipher vía @capacitor-community/sqlite) para Android e iOS.
 * La clave de cifrado se genera aleatoriamente por dispositivo y se custodia en Keystore/Keychain nativo.
 */
import { CapacitorSQLite } from '@capacitor-community/sqlite';
import {
  SCHEMA_SQL,
  SQL_INSERT_MED_SIN_ID,
  SQL_INSERT_MED_CON_ID,
  mapPacienteDesdeFila,
  mapMedDesdeFila,
  mapHistorialDesdeFila,
  valoresInsertMedicamento,
  valoresInsertHistorialBackup
} from './sqliteMappers.js';

const DB_NAME = 'pastillero_db';
let conexionListaPromise = null;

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

  async registrarTomaTransaccion(toma, ahoraIso, cant, estado = 'tomado') {
    const esTomado = estado === 'tomado';
    const cantFinal = esTomado ? cant : 0;
    await conTransaccion(async () => {
      await run(
        `INSERT INTO historial (medicamento_id, medicamento_nombre, hora_programada, hora_tomada, estado, cantidad_descontada)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(medicamento_id, hora_programada) DO UPDATE SET
           hora_tomada=excluded.hora_tomada, estado=excluded.estado, cantidad_descontada=excluded.cantidad_descontada`,
        [toma.medicamento.id, toma.medicamento.nombre, toma.horaProgramadaId, ahoraIso, estado || 'tomado', cantFinal],
        false
      );
      if (esTomado && cantFinal > 0) {
        await run(
          'UPDATE medicamentos SET stock = MAX(0, COALESCE(stock, 0) - ?) WHERE id = ?',
          [cantFinal, toma.medicamento.id],
          false
        );
      }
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
      const nowIso = new Date().toISOString();
      for (const h of datos.historial || []) {
        await run(
          `INSERT INTO historial (medicamento_id, medicamento_nombre, hora_programada, hora_tomada, estado, cantidad_descontada)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(medicamento_id, hora_programada) DO UPDATE SET
             hora_tomada=excluded.hora_tomada, estado=excluded.estado, cantidad_descontada=excluded.cantidad_descontada`,
          valoresInsertHistorialBackup(h, nowIso),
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
