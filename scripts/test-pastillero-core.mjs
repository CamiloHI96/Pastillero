/**
 * Suite de Pruebas Unitarias e Integración de Pastillero (Core Offline):
 * - Frecuencias diarias (cada 4/6/8/12/24h), días fijos, semanal, quincenal y mensual sin reloj
 * - Tratamientos temporales (fechaFin local), próxima toma y racha de cumplimiento
 * - Recordatorio de respaldo offline (>=15 días / sin copia) y normalización
 */
import assert from 'node:assert/strict';

import {
  calcularTomasDelDia,
  obtenerTextoFrecuencia,
  calcularFechaFinLocal,
  formatearFechaLocalISO,
  estaDentroDeDuracion,
  esTratamientoFinalizado,
  obtenerProximaFechaToma,
  calcularRachaCumplimiento,
  calcularDiasStockRestante,
  formatearFechaES,
  diasRestantesTratamiento,
  PAUTA_A_HORAS,
  HORAS_A_PAUTA,
  pautaDesdeFrecuenciaHoras,
  horasDesdePauta
} from '../src/utils/timeUtils.js';
import { diasDesdeBackup, necesitaRecordatorioBackup } from '../src/utils/network.js';
import {
  leerPreferenciasAccesibilidad,
  limpiarAlmacenamientoApp,
  APP_RESET_LOCAL_KEYS,
  APP_RESET_SESSION_KEYS
} from '../src/utils/accessibility.js';
import { normalizarTexto, limpiarProposito, ordenarPorNombre } from '../src/utils/archivoUtils.js';
import {
  validarEstructuraBackup,
  registrarTomaEnBD,
  registrarNoTomadoEnBD,
  deshacerTomaEnBD,
  restaurarDatosBackup,
  vaciarHistorialConRestitucion,
  generarPaqueteBackup
} from '../src/db/operaciones.js';
import {
  LOG_STORAGE_KEY,
  LOG_DISCRETO_KEY,
  esModoLogDiscreto,
  cambiarModoLogDiscreto,
  describirCambiosObjeto,
  filtrarLogs
} from '../src/utils/logger.js';
import {
  normalizarFranjaId,
  formatearHora12h,
  exportarPlanMedicamentosParaIA,
  parsearYValidarPlanIA,
  auditarConflictosPlanIA,
  agruparTomasPorFranja,
  obtenerHorasPorDefecto,
  ajustarHorasSegunPauta,
  franjaDesdeHoraHHMM,
  calcularAtrasoToma
} from '../src/utils/horariosPlan.js';
import {
  obtenerHorasEfectivasMed,
  calcularTomasPendientesDia,
  calcularAdherenciaReal,
  esEstadoNoTomado,
  obtenerMotivoNoTomado
} from '../src/utils/adherenciaUtils.js';
import {
  registrarBackHandler,
  ejecutarBackNavegacion
} from '../src/utils/backNavigation.js';
import { sumarStockMedicamentoExistenteBD } from '../src/db/repositorio.js';
import { valoresInsertHistorialBackup } from '../src/db/sqliteMappers.js';
import { construirResumenSemanaHistorial, agruparHistorialFiltrado } from '../src/utils/historialUtils.js';
import {
  resumirHorasAlarmas,
  construirNotificacionesAlarmas,
  necesitaPermisosAlarmasNativas
} from '../src/platform/alarmas.js';
import { normalizarRepoGithub, esVersionMayor, construirUrlApiReleaseGithub } from '../src/platform/actualizaciones.js';
import { generarMatrizQR } from '../src/utils/qrOffline.js';
import {
  guardarPinSeguro,
  verificarPinSeguro,
  validarFormatoPin,
  hashearPinConSalt,
  tienePinConfigurado,
  eliminarPinSeguro,
  obtenerEstadoBloqueoPin,
  registrarIntentoFallidoPin,
  limpiarBloqueoPin,
  PIN_HASH_KEY,
  PIN_LEGACY_KEY,
  PIN_ATTEMPTS_KEY,
  cifrarBackupConClave,
  descifrarBackupConClave,
  esBackupCifrado
} from '../src/utils/seguridadCrypto.js';

let passed = 0;
let failed = 0;

function test(nombre, fn) {
  try {
    fn();
    console.log(`✅ PASS: ${nombre}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${nombre}\n   -> ${err.message}`);
    failed++;
  }
}

console.log('\n🧪 Ejecutando Suite Core Pastillero...\n');

test('calcularTomasDelDia soporta pauta diaria cada 4h, 6h, 8h, 12h y 24h sin reloj', () => {
  const hoy = new Date(2026, 11, 7, 10, 0);
  assert.equal(calcularTomasDelDia({ tipoFrecuencia: 'diario', pauta: '1_dia' }, hoy).length, 1);
  assert.equal(calcularTomasDelDia({ tipoFrecuencia: 'diario', pauta: '2_dia' }, hoy).length, 2);
  assert.equal(calcularTomasDelDia({ tipoFrecuencia: 'diario', pauta: '3_dia' }, hoy).length, 3);
  assert.equal(calcularTomasDelDia({ tipoFrecuencia: 'diario', pauta: '4_dia' }, hoy).length, 4);
  assert.equal(calcularTomasDelDia({ tipoFrecuencia: 'diario', pauta: '6_dia' }, hoy).length, 6);
});

test('calcularTomasDelDia soporta pauta semanal de exactamente 1 día', () => {
  const medSemanal = {
    nombre: 'Metotrexato',
    tipoFrecuencia: 'semanal',
    diasSemana: [1] // Lunes
  };
  const lunes = new Date(2026, 10, 23, 9, 0);
  const martes = new Date(2026, 10, 24, 9, 0);
  assert.equal(calcularTomasDelDia(medSemanal, lunes).length, 1);
  assert.equal(calcularTomasDelDia(medSemanal, martes).length, 0);
  assert.equal(obtenerTextoFrecuencia(medSemanal), 'Cada Lunes');
});

test('calcularTomasDelDia soporta pauta quincenal exacta (cada 15 días en hora local)', () => {
  const medQuincenal = {
    nombre: 'Vitamina D',
    tipoFrecuencia: 'quincenal',
    fechaInicioCiclo: '2026-11-01'
  };
  assert.equal(calcularTomasDelDia(medQuincenal, new Date(2026, 10, 1, 10, 0)).length, 1);
  assert.equal(calcularTomasDelDia(medQuincenal, new Date(2026, 10, 8, 10, 0)).length, 0);
  assert.equal(calcularTomasDelDia(medQuincenal, new Date(2026, 10, 16, 10, 0)).length, 1);
  assert.equal(calcularTomasDelDia(medQuincenal, new Date(2026, 11, 1, 10, 0)).length, 1);
  assert.ok(obtenerTextoFrecuencia(medQuincenal).includes('15'));
});

test('calcularTomasDelDia soporta pauta mensual incluyendo meses cortos (día 31)', () => {
  const medMensual = {
    nombre: 'B12 Mensual',
    tipoFrecuencia: 'mensual',
    diaMes: 31
  };
  assert.equal(calcularTomasDelDia(medMensual, new Date(2026, 0, 31, 10, 0)).length, 1);
  assert.equal(calcularTomasDelDia(medMensual, new Date(2026, 1, 28, 10, 0)).length, 1);
  assert.equal(calcularTomasDelDia(medMensual, new Date(2026, 1, 15, 10, 0)).length, 0);
  assert.equal(calcularTomasDelDia(medMensual, new Date(2026, 3, 30, 10, 0)).length, 1);
  assert.ok(obtenerTextoFrecuencia(medMensual).includes('31'));
});

test('tratamientos temporales dejan de programarse después de fechaFin local', () => {
  const inicio = new Date(2026, 10, 10, 9, 0);
  const fechaFin = calcularFechaFinLocal(5, inicio);
  assert.equal(fechaFin, '2026-11-14');

  const antibiotico = {
    id: 25,
    nombre: 'Amoxicilina',
    tipoFrecuencia: 'diario',
    pauta: '2_dia',
    fechaFin
  };

  assert.equal(estaDentroDeDuracion(antibiotico, new Date(2026, 10, 14, 18, 0)), true);
  assert.equal(calcularTomasDelDia(antibiotico, new Date(2026, 10, 14, 7, 0)).length, 2);
  assert.equal(esTratamientoFinalizado(antibiotico, new Date(2026, 10, 15, 7, 0)), true);
  assert.equal(calcularTomasDelDia(antibiotico, new Date(2026, 10, 15, 7, 0)).length, 0);
  assert.ok(obtenerTextoFrecuencia(antibiotico).includes('Hasta 2026-11-14'));
});

test('3 veces por semana y próxima toma muestran solo el día que corresponde', () => {
  const tresVecesSemana = {
    id: 30,
    nombre: 'Vitamina B',
    activo: true,
    tipoFrecuencia: 'dias_semana',
    diasSemana: [1, 3, 5] // Lun, Mié, Vie
  };
  const lunes = new Date(2026, 10, 23, 8, 0);
  const martes = new Date(2026, 10, 24, 8, 0);
  const miercoles = new Date(2026, 10, 25, 8, 0);

  assert.equal(calcularTomasDelDia(tresVecesSemana, lunes).length, 1);
  assert.equal(calcularTomasDelDia(tresVecesSemana, martes).length, 0);
  assert.equal(obtenerProximaFechaToma(tresVecesSemana, martes).getDay(), miercoles.getDay());
});

test('cantidadPorToma > 1 y registros antiguos con horas quedan sin reloj', () => {
  const med = {
    id: 50,
    nombre: 'Acetaminofén',
    tipoFrecuencia: 'diario',
    pauta: '3_dia',
    cantidadPorToma: 2,
    horasProgramadas: ['08:00', '16:00', '00:00']
  };
  const tomas = calcularTomasDelDia(med, new Date(2026, 10, 25, 10, 0));
  assert.equal(tomas.length, 3);
  assert.equal(tomas[0].sinHora, true);
  assert.equal(tomas[0].cantidadPorToma, 2);
  assert.ok(obtenerTextoFrecuencia(med).startsWith('2 por toma ·'));
  assert.ok(!obtenerTextoFrecuencia(med).includes('08:00'));
});

test('calcularRachaCumplimiento cuenta días consecutivos cumplidos al 100%', () => {
  const med = { id: 41, nombre: 'Atorvastatina', activo: true, tipoFrecuencia: 'diario', pauta: '1_dia' };
  const hoy = new Date(2026, 10, 25, 10, 0);
  const historial = [
    { medicamentoId: 41, horaProgramada: '2026-11-24#toma-1', estado: 'tomado' },
    { medicamentoId: 41, horaProgramada: '2026-11-23#toma-1', estado: 'tomado' }
  ];
  assert.equal(calcularRachaCumplimiento([med], historial, hoy), 2);
});

test('recordatorio de backup detecta falta de copia o >=15 días sin exportar', () => {
  const hoy = new Date(2026, 11, 7, 12, 0);
  assert.equal(necesitaRecordatorioBackup(0, null, hoy), false);
  assert.equal(necesitaRecordatorioBackup(5, null, hoy), true);
  assert.equal(necesitaRecordatorioBackup(5, new Date(2026, 11, 4, 12, 0).toISOString(), hoy), false);
  assert.equal(diasDesdeBackup(new Date(2026, 10, 20, 12, 0).toISOString(), hoy), 17);
  assert.equal(necesitaRecordatorioBackup(5, new Date(2026, 10, 20, 12, 0).toISOString(), hoy), true);
});

test('normalizarTexto elimina tildes, mayúsculas y espacios extras', () => {
  assert.equal(normalizarTexto('  Ácido   Fólico  '), 'acido folico');
  assert.equal(normalizarTexto('Valsartán'), 'valsartan');
});

test('leerPreferenciasAccesibilidad y limpiarAlmacenamientoApp gestionan preferencias y reset total', () => {
  const crearMockStorage = (inicial = {}) => {
    const map = new Map(Object.entries(inicial));
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
      has: (k) => map.has(k)
    };
  };

  const mockLocal = crearMockStorage({
    pastillero_modo_grande: 'true',
    pastillero_alto_contraste: 'true',
    pastillero_reducir_movimiento: 'false',
    pastillero_pin: '1234',
    [LOG_STORAGE_KEY]: '[]',
    pastillero_tema_preferido: 'dark'
  });
  const mockSession = crearMockStorage({
    pastillero_sesion_activa: 'true',
    pastillero_registro_omitido: 'true'
  });

  const prefs = leerPreferenciasAccesibilidad(mockLocal);
  assert.deepEqual(prefs, { modoGrande: true, altoContraste: true, reducirMovimiento: false });

  limpiarAlmacenamientoApp({ localStorageRef: mockLocal, sessionStorageRef: mockSession });
  APP_RESET_LOCAL_KEYS.forEach(k => assert.equal(mockLocal.has(k), false));
  APP_RESET_SESSION_KEYS.forEach(k => assert.equal(mockSession.has(k), false));
  assert.equal(mockLocal.getItem('pastillero_tema_preferido'), 'dark');
});

test('formatearFechaLocalISO preserva día local nocturno sin brincar a mañana UTC', () => {
  const nocheLocal = new Date(2026, 11, 7, 23, 30, 0);
  assert.equal(formatearFechaLocalISO(nocheLocal), '2026-12-07');
});

test('validarEstructuraBackup acepta copia válida y rechaza archivos inválidos', () => {
  const valido = validarEstructuraBackup({ datos: { paciente: [], medicamentos: [{ nombre: 'Test' }], historial: [] } });
  assert.equal(valido.medicamentos.length, 1);
  assert.throws(() => validarEstructuraBackup({}), /formato válido/);
  assert.throws(() => validarEstructuraBackup({ datos: { medicamentos: 'no-array' } }), /formato válido/);
});

test('describirCambiosObjeto y filtrarLogs generan diff seguro y filtran por categoría/texto', () => {
  const diff = describirCambiosObjeto(
    { nombre: 'Juan', alergias: 'Ninguna', contactoEmergenciaNombre: 'Ana' },
    { nombre: 'Juan', alergias: 'Penicilina', contactoEmergenciaNombre: 'María' },
    { nombre: 'Nombre', alergias: 'Alergias', contactoEmergenciaNombre: 'Contacto auxilio' }
  );
  assert.ok(diff.includes('Alergias: "Ninguna" → "Penicilina"'));
  assert.ok(diff.includes('Contacto auxilio: "Ana" → "María"'));
  assert.ok(!diff.includes('Nombre:'));

  const logs = [
    { categoria: 'SEGURIDAD', accion: 'PIN_MODIFICADO', detalle: 'Actualizado' },
    { categoria: 'FARMACO', accion: 'MEDICAMENTO_CREADO', detalle: 'Omeprazol' },
    { categoria: 'PWA', accion: 'ACTUALIZACION_APLICADA', detalle: 'Nueva versión' }
  ];
  assert.equal(filtrarLogs(logs, 'SEGURIDAD', '').length, 1);
  assert.equal(filtrarLogs(logs, 'TODOS', 'omeprazol').length, 1);
  assert.equal(filtrarLogs(logs, 'PWA', 'versión').length, 1);
});

test('exportarPlanMedicamentosParaIA omite datos sensibles y calcula vecesAlDia/cantidadPorToma', () => {
  const salida = exportarPlanMedicamentosParaIA([
    {
      id: 10,
      nombre: 'Espironolactona 25 mg',
      dosis: '25 mg',
      tipoFrecuencia: 'diario',
      pauta: '2_dia',
      cantidadPorToma: 2,
      proposito: 'Corazón',
      activo: true,
      pinHash: 'secreto_no_exportar'
    },
    { id: 11, nombre: 'Inactivo', activo: false }
  ]);
  const textoJson = JSON.stringify(salida);
  assert.equal(salida.medicamentos.length, 1);
  assert.equal(salida.medicamentos[0].vecesAlDia, 2);
  assert.equal(salida.medicamentos[0].cantidadPorToma, 2);
  assert.ok(salida.medicamentos[0].frecuenciaDetalle.includes('Diario'));
  assert.ok(salida.prompt_para_ia.includes('auditoria_ia'));
  assert.ok(!salida.prompt_para_ia.includes('ELI5'));
  assert.ok(salida.prompt_para_ia.includes('lenguaje cotidiano'));
  assert.ok(salida.prompt_para_ia.includes('bloquesHorarios'));
  assert.ok(!textoJson.includes('secreto_no_exportar'));
  assert.ok(!textoJson.includes('pinHash'));
});

test('normalizarFranjaId y parsearYValidarPlanIA procesan JSON en bloque markdown e ignoran inactivos', () => {
  assert.equal(normalizarFranjaId('En Ayunas'), 'ayunas');
  assert.equal(normalizarFranjaId('Mañana'), 'manana');
  assert.equal(normalizarFranjaId('Medio día'), 'mediodia');
  assert.equal(normalizarFranjaId('Antes de dormir'), 'noche');

  const activos = [
    { id: 1, nombre: 'Espironolactona', cantidadPorToma: 1, activo: true },
    { id: 2, nombre: 'Omeprazol', cantidadPorToma: 1, activo: true }
  ];
  const respuestaIA = 'Aquí tienes:\n```json\n' + JSON.stringify({
    auditoria_ia: {
      interacciones_todo_el_dia: ['Separados los medicamentos correctamente en el día.'],
      chequeo_reglas_app: 'Enum y longitudes verificados.'
    },
    medicamentos: [
      {
        idLocal: 1,
        nombre: 'Espironolactona',
        usoClinico: 'Corazón y presión arterial (diurético)',
        cantidadPorToma: 2,
        bloquesHorarios: ['Mañana', 'Tarde'],
        horasSugeridas: ['08:00', '15:30'],
        indicacionToma: 'Antes de las 4 p.m.',
        motivoOrden: 'Diurético para evitar despertar de noche'
      },
      { idLocal: 99, nombre: 'Inexistente', bloquesHorarios: ['noche'] }
    ]
  }) + '\n```';

  const { coincidencias, ignorados, auditoriaIA, alertas } = parsearYValidarPlanIA(respuestaIA, activos);
  assert.equal(coincidencias.length, 1);
  assert.equal(auditoriaIA.notas.length, 1);
  assert.equal(alertas.length, 0);
  assert.equal(coincidencias[0].proposito, 'Corazón y presión arterial (diurético)');
  assert.equal(coincidencias[0].cantidadPorToma, 2);
  assert.deepEqual(coincidencias[0].bloquesHorarios, ['manana', 'tarde']);
  assert.deepEqual(coincidencias[0].horasSugeridas, ['08:00', '15:30']);
  assert.equal(ignorados.length, 1);
});

test('auditarConflictosPlanIA detecta choque de Hierro + Omeprazol <2h y diurético de noche', () => {
  const conChoque = [
    { id: 1, nombre: 'Omeprazol', bloquesHorarios: ['ayunas'], horasSugeridas: ['06:00'], indicacionToma: 'Antes de comer' },
    { id: 2, nombre: 'Acido Folico + Hierro (Ferroso) Fumarato', bloquesHorarios: ['ayunas'], horasSugeridas: ['06:30'], indicacionToma: 'Evitar lacteos por 2 horas' },
    { id: 3, nombre: 'Furosemida', bloquesHorarios: ['noche'], horasSugeridas: ['21:00'], indicacionToma: '' }
  ];
  const alertas = auditarConflictosPlanIA(conChoque);
  assert.ok(alertas.some(a => a.idMed === 2 && a.bloqueSugerido === 'tarde'));
  assert.ok(alertas.some(a => a.idMed === 3 && a.bloqueSugerido === 'manana'));

  const corregido = [
    { id: 1, nombre: 'Omeprazol', bloquesHorarios: ['ayunas'], horasSugeridas: ['06:00'], indicacionToma: 'Antes de comer' },
    { id: 2, nombre: 'Acido Folico + Hierro (Ferroso) Fumarato', bloquesHorarios: ['tarde'], horasSugeridas: ['16:00'], indicacionToma: 'Evitar lacteos por 2 horas' },
    { id: 3, nombre: 'Furosemida', bloquesHorarios: ['manana'], horasSugeridas: ['08:00'], indicacionToma: '' }
  ];
  assert.equal(auditarConflictosPlanIA(corregido).length, 0);
});

test('agruparTomasPorFranja distribuye dosis múltiples por franja y respeta el orden del día', () => {
  const medA = {
    id: 1,
    nombre: 'Espironolactona',
    bloquesHorarios: ['manana', 'tarde'],
    horasSugeridas: ['08:00', '16:00']
  };
  const medB = {
    id: 2,
    nombre: 'Levotiroxina',
    bloquesHorarios: ['ayunas'],
    horasSugeridas: ['06:00']
  };
  const bloques = agruparTomasPorFranja([
    { medicamento: medA, tomas: [{ indiceToma: 1, tomada: false }, { indiceToma: 2, tomada: false }] },
    { medicamento: medB, tomas: [{ indiceToma: 1, tomada: false }] }
  ]);
  assert.deepEqual(bloques.map(b => b.id), ['ayunas', 'manana', 'tarde']);
  assert.equal(bloques[0].items[0].medicamento.nombre, 'Levotiroxina');
  assert.equal(bloques[1].items[0].horaSugerida, '08:00');
  assert.equal(bloques[2].items[0].horaSugerida, '16:00');
});

test('formatearHora12h convierte horas 24h a formato legible a. m. / p. m.', () => {
  assert.equal(formatearHora12h('00:15'), '12:15 a. m.');
  assert.equal(formatearHora12h('08:00'), '8:00 a. m.');
  assert.equal(formatearHora12h('12:00'), '12:00 p. m.');
  assert.equal(formatearHora12h('18:00'), '6:00 p. m.');
  assert.equal(formatearHora12h('21:30'), '9:30 p. m.');
  assert.equal(formatearHora12h(''), '');
});

test('limpiarProposito, ordenarPorNombre y diasRestantesTratamiento operan sin fallos', () => {
  assert.equal(limpiarProposito('Tratamiento Médico'), '');
  assert.equal(limpiarProposito('Cuida el corazón'), 'Cuida el corazón');
  const ordenados = ordenarPorNombre([{ nombre: 'Zinc' }, { nombre: 'Ácido Fólico' }, { nombre: 'Metoprolol' }]);
  assert.deepEqual(ordenados.map(m => m.nombre), ['Ácido Fólico', 'Metoprolol', 'Zinc']);

  const hoy = new Date(2026, 11, 7, 10, 0);
  assert.equal(diasRestantesTratamiento({ fechaFin: null }, hoy), null);
  assert.equal(diasRestantesTratamiento({ fechaFin: '2026-12-07' }, hoy), 0);
  assert.equal(diasRestantesTratamiento({ fechaFin: '2026-12-10' }, hoy), 3);
  assert.equal(diasRestantesTratamiento({ fechaFin: '2026-12-05' }, hoy), null);

  assert.equal(calcularDiasStockRestante({ stock: 12, tipoFrecuencia: 'diario', pauta: '2_dia', cantidadPorToma: 2 }), 3);
  assert.equal(calcularDiasStockRestante({ stock: 4, tipoFrecuencia: 'semanal', cantidadPorToma: 1 }), 28);
  assert.equal(calcularDiasStockRestante({ stock: 0, tipoFrecuencia: 'diario', pauta: '1_dia' }), 0);
  assert.ok(formatearFechaES(new Date(2026, 11, 7, 12, 0), { year: 'numeric', month: 'long' }).toLowerCase().includes('diciembre'));
});

test('resumirHorasAlarmas y construirNotificacionesAlarmas programan dosis, refuerzo +30m, resumen 21:00 y omiten ya tomadas', () => {
  const ahora = new Date(2026, 11, 7, 6, 0, 0);
  const meds = [
    {
      id: 1,
      nombre: 'Levotiroxina',
      dosis: '50 mcg',
      tipoFrecuencia: 'diario',
      pauta: '1_dia',
      bloquesHorarios: ['ayunas'],
      horasSugeridas: ['06:30'],
      activo: true
    },
    {
      id: 2,
      nombre: 'Hierro Fumarato',
      dosis: '200 mg',
      tipoFrecuencia: 'dias_semana',
      diasSemana: [1, 3, 5],
      bloquesHorarios: ['tarde'],
      horasSugeridas: ['16:00'],
      activo: true
    }
  ];

  const resumen = resumirHorasAlarmas(meds);
  assert.equal(resumen.length, 2);
  assert.equal(resumen[0].hora12, '6:30 a. m.');
  assert.equal(resumen[1].hora12, '4:00 p. m.');

  const historialHoy = [{ medicamentoId: 1, horaProgramada: '2026-12-07#toma-1', estado: 'tomado' }];
  const notifDiscreta = construirNotificacionesAlarmas(meds, {
    discreto: true,
    historial: historialHoy,
    ahora,
    diasVentana: 2
  });
  assert.ok(notifDiscreta.length >= 3);
  assert.ok(notifDiscreta.every(n => n.schedule?.at instanceof Date));
  assert.ok(!notifDiscreta.some(n => n.schedule.at.getDate() === 7 && n.schedule.at.getHours() === 6));
  const refuerzoHierro = notifDiscreta.find(
    n => n.tipo === 'refuerzo' && n.schedule.at.getDate() === 7 && n.schedule.at.getHours() === 16 && n.schedule.at.getMinutes() === 30
  );
  assert.ok(refuerzoHierro);
  assert.ok(!refuerzoHierro.body.includes('Hierro'));
  assert.ok(notifDiscreta.some(n => n.tipo === 'resumen' && n.schedule.at.getHours() === 21));

  const notifDetallada = construirNotificacionesAlarmas(meds, {
    discreto: false,
    historial: historialHoy,
    ahora,
    diasVentana: 2
  });
  const mananaLevo = notifDetallada.find(
    n => n.tipo === 'principal' && n.schedule.at.getDate() === 8 && n.schedule.at.getHours() === 6
  );
  assert.ok(mananaLevo?.body.includes('Levotiroxina'));
  assert.ok(!notifDetallada.some(n => n.schedule.at.getDate() === 8 && n.schedule.at.getHours() === 16));
});

test('horas por defecto, atrasos por minuto, pendientes de ayer y adherencia real operan correctamente', () => {
  assert.deepEqual(obtenerHorasPorDefecto('diario', '2_dia'), ['08:00', '20:00']);
  assert.deepEqual(ajustarHorasSegunPauta(['07:15'], 'diario', '2_dia'), ['07:15', '20:00']);
  assert.equal(franjaDesdeHoraHHMM('06:30'), 'ayunas');
  assert.equal(franjaDesdeHoraHHMM('09:00'), 'manana');
  assert.equal(franjaDesdeHoraHHMM('21:00'), 'noche');

  const ahora = new Date(2026, 11, 8, 9, 45, 0);
  assert.equal(calcularAtrasoToma('09:35', ahora), null);
  assert.equal(calcularAtrasoToma('08:00', ahora)?.textoAtraso, 'Atrasada 1h 45m');
  assert.equal(calcularAtrasoToma('09:10', ahora)?.textoAtraso, 'Atrasada 35 min');

  const med = {
    id: 5,
    nombre: 'Metformina',
    tipoFrecuencia: 'diario',
    pauta: '2_dia',
    creadoEn: '2026-12-06T08:00:00',
    activo: true
  };
  assert.deepEqual(obtenerHorasEfectivasMed(med), ['08:00', '20:00']);

  const ayer = new Date(2026, 11, 7, 12, 0, 0);
  const hist = [{ medicamentoId: 5, horaProgramada: '2026-12-07#toma-1', estado: 'tomado' }];
  const pendientesAyer = calcularTomasPendientesDia([med], hist, ayer);
  assert.equal(pendientesAyer.length, 1);
  assert.equal(pendientesAyer[0].horaSugerida, '20:00');

  const adh = calcularAdherenciaReal([med], hist, ahora, 2);
  assert.equal(adh.esperadas, 3);
  assert.equal(adh.tomadas, 1);
  assert.equal(adh.porcentaje, 33);

  const medSplit = { id: 6, nombre: 'Sulfasalazina', tipoFrecuencia: 'diario', pauta: '2_dia', horasSugeridas: ['12:30', '20:00'], activo: true };
  const medTemprano = { id: 7, nombre: 'Prednisolona', tipoFrecuencia: 'diario', pauta: '1_dia', horasSugeridas: ['07:30'], activo: true };
  const ordenadosHora = calcularTomasPendientesDia([medSplit, medTemprano], [], ayer);
  assert.deepEqual(
    ordenadosHora.map(p => `${p.medicamento.nombre}@${p.horaSugerida}#${p.idxEnMed + 1}/${p.totalMed}`),
    ['Prednisolona@07:30#1/1', 'Sulfasalazina@12:30#1/2', 'Sulfasalazina@20:00#2/2']
  );

  // soloVencidasHasta oculta dosis futuras (20:00) cuando apenas es mediodía (13:00)
  const soloVencidasMediodia = calcularTomasPendientesDia([medSplit, medTemprano], [], ayer, {
    soloVencidasHasta: new Date(2026, 11, 7, 13, 0, 0)
  });
  assert.equal(soloVencidasMediodia.length, 2);
  assert.ok(!soloVencidasMediodia.some(p => p.horaSugerida === '20:00'));

  const planConManana = parsearYValidarPlanIA(
    { medicamentos: [{ idLocal: 7, bloquesHorarios: ['manana'], horasSugeridas: ['08:00'], indicacionToma: 'Tomala con un vaso de agua durante la manana para cuidar tu estomago' }] },
    [medTemprano]
  );
  assert.ok(planConManana.coincidencias[0].indicacionToma.includes('Tómala'));
  assert.ok(planConManana.coincidencias[0].indicacionToma.includes('mañana'));
  assert.ok(planConManana.coincidencias[0].indicacionToma.includes('estómago'));

  const exportado = exportarPlanMedicamentosParaIA([medTemprano]);
  assert.ok(exportado.prompt_para_ia.includes('vaso de agua'));
  assert.ok(exportado.prompt_para_ia.includes('mientras desayunas'));
  assert.ok(exportado.prompt_para_ia.includes('absorberla mejor'));
  assert.ok(!exportado.prompt_para_ia.includes('ELI5'));

  let cerrado = false;
  const quitar = registrarBackHandler(() => {
    cerrado = true;
    return true;
  });
  assert.equal(ejecutarBackNavegacion(), true);
  assert.equal(cerrado, true);
  quitar();
  assert.equal(ejecutarBackNavegacion(), false);
});

test('normalizarRepoGithub, esVersionMayor y construirUrlApiReleaseGithub validan formato y semver', () => {
  assert.equal(normalizarRepoGithub('https://github.com/camilo/pastillero/'), 'camilo/pastillero');
  assert.equal(
    construirUrlApiReleaseGithub('camilo/pastillero'),
    'https://api.github.com/repos/camilo/pastillero/releases/latest'
  );
  assert.equal(esVersionMayor('2.0.0', '2.1.0'), true);
  assert.equal(esVersionMayor('2.1.0', '2.0.9'), false);
  assert.throws(() => normalizarRepoGithub('solo-texto'), /usuario\/repositorio/);
});

async function testAsync(nombre, fn) {
  try {
    await fn();
    console.log(`✅ PASS: ${nombre}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${nombre}\n   -> ${err.message}`);
    failed++;
  }
}

await testAsync('guardarPinSeguro hashea el PIN con PBKDF2-SHA-256 + salt, migra legado y aplica bloqueo progresivo', async () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };

  mockStorage.setItem(PIN_LEGACY_KEY, '4321');
  assert.equal(tienePinConfigurado(mockStorage), true);
  assert.equal(await verificarPinSeguro('0000', mockStorage), false);
  assert.equal(await verificarPinSeguro('4321', mockStorage), true);
  assert.equal(mockStorage.getItem(PIN_LEGACY_KEY), null);
  assert.ok(mockStorage.getItem(PIN_HASH_KEY)?.includes('SHA-256'));

  await guardarPinSeguro('9876', mockStorage);
  const registroPBKDF2 = JSON.parse(mockStorage.getItem(PIN_HASH_KEY));
  assert.equal(registroPBKDF2.alg, 'PBKDF2-SHA-256');
  assert.equal(registroPBKDF2.iterations, 100000);
  assert.ok(!mockStorage.getItem(PIN_HASH_KEY)?.includes('9876'));
  assert.equal(await verificarPinSeguro('9876', mockStorage), true);
  assert.equal(await verificarPinSeguro('4321', mockStorage), false);

  // Migración automática transparente desde SHA-256 simple hacia PBKDF2-SHA-256
  const hashShaSimple = await hashearPinConSalt('2468', 'c2FsdA==');
  mockStorage.setItem(PIN_HASH_KEY, JSON.stringify({ alg: 'SHA-256', salt: 'c2FsdA==', hash: hashShaSimple }));
  assert.equal(await verificarPinSeguro('2468', mockStorage), true);
  assert.equal(JSON.parse(mockStorage.getItem(PIN_HASH_KEY)).alg, 'PBKDF2-SHA-256');

  // Control persistente de intentos fallidos y bloqueo progresivo (30s -> 120s)
  for (let i = 0; i < 4; i++) {
    const res = registrarIntentoFallidoPin(mockStorage, 1000 + i);
    assert.equal(res.bloqueoActivado, false);
  }
  const bloqueo1 = registrarIntentoFallidoPin(mockStorage, 2000);
  assert.equal(bloqueo1.bloqueoActivado, true);
  assert.equal(bloqueo1.segundosBloqueo, 30);
  assert.equal(obtenerEstadoBloqueoPin(mockStorage, 5000).segundosBloqueo, 27);
  for (let i = 0; i < 5; i++) registrarIntentoFallidoPin(mockStorage, 40000 + i);
  assert.equal(obtenerEstadoBloqueoPin(mockStorage, 40010).segundosBloqueo, 120);
  limpiarBloqueoPin(mockStorage);
  assert.equal(mockStorage.getItem(PIN_ATTEMPTS_KEY), null);

  eliminarPinSeguro(mockStorage);
  assert.equal(tienePinConfigurado(mockStorage), false);
});

await testAsync('cifrarBackupConClave y descifrarBackupConClave protegen con AES-GCM-256 y rechazan clave errónea', async () => {
  const backupOriginal = {
    app: 'Pastillero',
    datos: { paciente: [{ id: 1, nombre: 'Sandra' }], medicamentos: [{ nombre: 'Omeprazol' }], historial: [] }
  };
  const cifrado = await cifrarBackupConClave(backupOriginal, 'MiClave2026');
  assert.equal(esBackupCifrado(cifrado), true);
  assert.equal(validarEstructuraBackup(cifrado)._cifrado, true);
  assert.ok(!JSON.stringify(cifrado).includes('Omeprazol'));

  const descifrado = await descifrarBackupConClave(cifrado, 'MiClave2026');
  assert.equal(descifrado.datos.medicamentos[0].nombre, 'Omeprazol');
  await assert.rejects(() => descifrarBackupConClave(cifrado, 'ClaveMala'), /Contraseña incorrecta/);
});

test('pautaDesdeFrecuenciaHoras, horasDesdePauta y validarFormatoPin operan con mapas únicos', () => {
  assert.equal(PAUTA_A_HORAS['3_dia'], 8);
  assert.equal(HORAS_A_PAUTA[12], '2_dia');
  assert.equal(pautaDesdeFrecuenciaHoras(6), '4_dia');
  assert.equal(pautaDesdeFrecuenciaHoras(8, '2_dia'), '2_dia');
  assert.equal(horasDesdePauta('6_dia'), 4);
  assert.equal(validarFormatoPin(' 1234 '), '1234');
  assert.throws(() => validarFormatoPin('12'), /4 dígitos/);
  assert.throws(() => validarFormatoPin('12a4'), /4 dígitos/);
});

test('esModoLogDiscreto y cambiarModoLogDiscreto persisten estado y APP_RESET_LOCAL_KEYS incluye claves nuevas', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  assert.equal(esModoLogDiscreto(mockStorage), false);
  cambiarModoLogDiscreto(true, mockStorage);
  assert.equal(esModoLogDiscreto(mockStorage), true);
  assert.equal(mockStorage.getItem(LOG_DISCRETO_KEY), 'true');
  cambiarModoLogDiscreto(false, mockStorage);
  assert.equal(esModoLogDiscreto(mockStorage), false);
  assert.ok(APP_RESET_LOCAL_KEYS.includes(LOG_DISCRETO_KEY));
  assert.ok(APP_RESET_LOCAL_KEYS.includes('pastillero_github_repo'));
});

await testAsync('operaciones BD ejecutan toma, restitución, backup portable y vaciado atómico', async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  await restaurarDatosBackup({
    paciente: [{ id: 1, nombre: 'Elena', proteccionPin: true }],
    medicamentos: [{ id: 7, nombre: 'Enalapril', nombreNormalizado: 'enalapril', stock: 10, cantidadPorToma: 2, activo: true }],
    historial: []
  });
  await registrarTomaEnBD({
    medicamento: { id: 7, nombre: 'Enalapril', stock: 10, cantidadPorToma: 2 },
    horaProgramadaId: '2026-12-09_t0',
    cantidadPorToma: 2
  });
  let paquete = await generarPaqueteBackup();
  assert.equal(paquete.datos.medicamentos[0].stock, 8);
  assert.equal(paquete.datos.historial.length, 1);

  await deshacerTomaEnBD(paquete.datos.historial[0]);
  paquete = await generarPaqueteBackup();
  assert.equal(paquete.datos.medicamentos[0].stock, 10);
  assert.equal(paquete.datos.historial.length, 0);

  await registrarTomaEnBD({
    medicamento: { id: 7, nombre: 'Enalapril', stock: 10, cantidadPorToma: 2 },
    horaProgramadaId: '2026-12-09_t1',
    cantidadPorToma: 2
  });
  await registrarNoTomadoEnBD(
    { medicamento: { id: 7, nombre: 'Enalapril', stock: 8, cantidadPorToma: 2 }, horaProgramadaId: '2026-12-09_t2' },
    'Sin existencias'
  );
  paquete = await generarPaqueteBackup();
  assert.equal(paquete.datos.medicamentos[0].stock, 8);
  assert.equal(paquete.datos.historial.length, 2);
  const regNoTomado = paquete.datos.historial.find(h => h.horaProgramada === '2026-12-09_t2');
  assert.equal(esEstadoNoTomado(regNoTomado.estado), true);
  assert.equal(obtenerMotivoNoTomado(regNoTomado.estado), 'Sin existencias');
  assert.equal(regNoTomado.cantidadDescontada, 0);

  await deshacerTomaEnBD(regNoTomado);
  paquete = await generarPaqueteBackup();
  assert.equal(paquete.datos.medicamentos[0].stock, 8);

  const totalVaciado = await vaciarHistorialConRestitucion();
  assert.equal(totalVaciado, 1);
  paquete = await generarPaqueteBackup();
  assert.equal(paquete.datos.medicamentos[0].stock, 10);
  delete globalThis.localStorage;
});

test('validarEstructuraBackup y parsearYValidarPlanIA truncan campos excesivos y limitan arreglos', () => {
  const backupLargo = validarEstructuraBackup({
    app: 'Pastillero',
    datos: {
      paciente: [{ id: 1, nombre: 'A'.repeat(200), alergias: 'B'.repeat(400) }],
      medicamentos: [{ nombre: 'X'.repeat(250), stock: -5, cantidadPorToma: 99 }],
      historial: []
    }
  });
  assert.equal(backupLargo.paciente[0].nombre.length, 80);
  assert.equal(backupLargo.paciente[0].alergias.length, 200);
  assert.equal(backupLargo.medicamentos[0].nombre.length, 120);
  assert.equal(backupLargo.medicamentos[0].stock, 0);
  assert.equal(backupLargo.medicamentos[0].cantidadPorToma, 20);

  const plan = parsearYValidarPlanIA(
    { medicamentos: [{ idLocal: 1, bloquesHorarios: Array(10).fill('Mañana'), horasSugeridas: Array(10).fill('08:00'), indicacionToma: 'Z'.repeat(300) }] },
    [{ id: 1, nombre: 'Losartán', tipoFrecuencia: 'diario', pauta: '1_dia', activo: true }]
  );
  assert.equal(plan.coincidencias[0].bloquesHorarios.length, 8);
  assert.equal(plan.coincidencias[0].indicacionToma.length, 140);
});

test('generarMatrizQR crea matriz cuadrada ISO con esquinas finder 7x7 y acota textos largos', () => {
  const { size, grid } = generarMatrizQR('PASTILLERO|PACIENTE:Ana|MED:Losartan 50mg');
  assert.ok(size >= 21);
  assert.equal(grid.length, size);
  assert.equal(grid[0].length, size);
  assert.equal(grid[0][0], 1);
  assert.equal(grid[6][6], 1);
  assert.equal(grid[0][size - 1], 1);
  assert.equal(grid[size - 1][0], 1);
  const largo = generarMatrizQR('X'.repeat(500));
  assert.equal(largo.size, 53);
  assert.equal(largo.grid.length, 53);
});

test('necesitaPermisosAlarmasNativas detecta permisos faltantes al abrir en nativo y se limpia en reset', () => {
  assert.deepEqual(necesitaPermisosAlarmasNativas({ permiso: 'prompt', exacto: 'denied' }, true, true), {
    faltaPermiso: true,
    faltaExacto: true,
    necesitaAlgo: true
  });
  assert.deepEqual(necesitaPermisosAlarmasNativas({ permiso: 'granted', exacto: 'denied' }, true, true), {
    faltaPermiso: false,
    faltaExacto: true,
    necesitaAlgo: true
  });
  assert.deepEqual(necesitaPermisosAlarmasNativas({ permiso: 'granted', exacto: 'denied' }, true, false), {
    faltaPermiso: false,
    faltaExacto: false,
    necesitaAlgo: false
  });
  assert.deepEqual(necesitaPermisosAlarmasNativas({ permiso: 'granted', exacto: 'granted' }, true, true), {
    faltaPermiso: false,
    faltaExacto: false,
    necesitaAlgo: false
  });
  assert.deepEqual(necesitaPermisosAlarmasNativas({ permiso: 'prompt', exacto: 'denied' }, false, true), {
    faltaPermiso: false,
    faltaExacto: false,
    necesitaAlgo: false
  });
  assert.equal(APP_RESET_LOCAL_KEYS.includes('pastillero_permisos_inicio_v1'), true);
});

await testAsync('valoresInsertHistorialBackup, sumarStockMedicamentoExistenteBD y historialUtils preservan integridad', async () => {
  const filaNoTomado = valoresInsertHistorialBackup({
    medicamentoId: 5,
    medicamentoNombre: 'Hierro',
    horaProgramada: '2026-12-10_t1',
    horaTomada: '2026-12-10T10:00:00.000Z',
    estado: 'no_tomado:Sin existencias',
    cantidadDescontada: 0
  });
  assert.equal(filaNoTomado[4], 'no_tomado:Sin existencias');
  assert.equal(filaNoTomado[5], 0);

  const filaTomado = valoresInsertHistorialBackup({
    medicamentoId: 5,
    estado: 'tomado',
    cantidadDescontada: 2
  });
  assert.equal(filaTomado[5], 2);

  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  await restaurarDatosBackup({
    paciente: [],
    medicamentos: [
      {
        id: 11,
        nombre: 'Metformina',
        nombreNormalizado: 'metformina',
        stock: 10,
        cantidadPorToma: 1,
        horasSugeridas: ['08:00'],
        bloquesHorarios: ['manana'],
        activo: true
      }
    ],
    historial: []
  });
  await sumarStockMedicamentoExistenteBD(
    { id: 11, nombre: 'Metformina', stock: 10, dosis: '850 mg' },
    { stock: 20, dosis: '850 mg', horasSugeridas: ['08:00', '20:00'], bloquesHorarios: ['manana', 'noche'] }
  );
  const paquete = await generarPaqueteBackup();
  assert.equal(paquete.datos.medicamentos[0].stock, 30);
  assert.deepEqual(paquete.datos.medicamentos[0].horasSugeridas, ['08:00', '20:00']);
  assert.deepEqual(paquete.datos.medicamentos[0].bloquesHorarios, ['manana', 'noche']);
  delete globalThis.localStorage;

  const hoy = new Date(2026, 11, 10, 12, 0, 0);
  const semana = construirResumenSemanaHistorial(paquete.datos.medicamentos, [], hoy);
  assert.equal(semana.length, 7);
  assert.equal(semana.filter(d => d.esHoy).length, 1);

  const agr = agruparHistorialFiltrado({
    historial: [],
    medicamentos: paquete.datos.medicamentos,
    filtroRango: 'hoy',
    diaSeleccionado: null,
    hoyStr: '2026-12-10',
    ayerStr: '2026-12-09',
    ayerDate: new Date(2026, 11, 9, 12, 0, 0)
  });
  assert.deepEqual(agr.diasClavesOrdenadas, ['2026-12-10']);
});

console.log(`\n📊 Resultado Suite Core: ${passed} pasados, ${failed} fallidos.\n`);
if (failed > 0) process.exit(1);
