/**
 * Almacenamiento ligero en navegador Web (para previsualización rápida con `npm run dev` en PC)
 * que respeta exactamente el contrato de `sqliteStorage.js` sin depender de Dexie ni IndexedDB externo.
 */
const WEB_STORE_KEY = 'pastillero_web_preview_db';

function cargarEstado() {
  if (typeof localStorage === 'undefined') {
    return { paciente: null, medicamentos: [], historial: [], nextMedId: 1, nextHistId: 1 };
  }
  try {
    const raw = JSON.parse(localStorage.getItem(WEB_STORE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        paciente: raw.paciente || null,
        medicamentos: Array.isArray(raw.medicamentos) ? raw.medicamentos : [],
        historial: Array.isArray(raw.historial) ? raw.historial : [],
        nextMedId: Number(raw.nextMedId) || 1,
        nextHistId: Number(raw.nextHistId) || 1
      };
    }
  } catch {
    // Estado corrupto: reiniciar vista previa web limpia
  }
  return { paciente: null, medicamentos: [], historial: [], nextMedId: 1, nextHistId: 1 };
}

function guardarEstado(estado) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(WEB_STORE_KEY, JSON.stringify(estado));
  }
}

export const webFallbackStorage = {
  async leerPaciente() {
    return cargarEstado().paciente;
  },

  async guardarPaciente(p) {
    const estado = cargarEstado();
    estado.paciente = { ...p, id: 1 };
    guardarEstado(estado);
  },

  async listarMedicamentos() {
    return cargarEstado().medicamentos;
  },

  async obtenerMedicamento(id) {
    return cargarEstado().medicamentos.find(m => m.id === id) || null;
  },

  async crearMedicamento(med) {
    const estado = cargarEstado();
    const id = Number.isInteger(med.id) && med.id > 0 ? med.id : estado.nextMedId++;
    if (id >= estado.nextMedId) estado.nextMedId = id + 1;
    estado.medicamentos.push({ ...med, id, activo: med.activo !== false });
    guardarEstado(estado);
    return id;
  },

  async actualizarMedicamento(id, cambios) {
    const estado = cargarEstado();
    estado.medicamentos = estado.medicamentos.map(m => (m.id === id ? { ...m, ...cambios } : m));
    guardarEstado(estado);
  },

  async eliminarMedicamento(id) {
    const estado = cargarEstado();
    estado.medicamentos = estado.medicamentos.filter(m => m.id !== id);
    guardarEstado(estado);
  },

  async listarHistorial(limite = null) {
    const ordenado = [...cargarEstado().historial].sort((a, b) => (b.id || 0) - (a.id || 0));
    return limite ? ordenado.slice(0, limite) : ordenado;
  },

  async contarHistorial() {
    return cargarEstado().historial.length;
  },

  async registrarTomaTransaccion(toma, ahoraIso, cant, estado = 'tomado') {
    const esTomado = estado === 'tomado';
    const cantFinal = esTomado ? cant : 0;
    const estadoFinal = estado || 'tomado';
    const estadoBD = cargarEstado();
    const idx = estadoBD.historial.findIndex(
      h => h.medicamentoId === toma.medicamento.id && h.horaProgramada === toma.horaProgramadaId
    );
    if (idx >= 0) {
      estadoBD.historial[idx] = { ...estadoBD.historial[idx], horaTomada: ahoraIso, estado: estadoFinal, cantidadDescontada: cantFinal };
    } else {
      estadoBD.historial.push({
        id: estadoBD.nextHistId++,
        medicamentoId: toma.medicamento.id,
        medicamentoNombre: toma.medicamento.nombre,
        horaProgramada: toma.horaProgramadaId,
        horaTomada: ahoraIso,
        estado: estadoFinal,
        cantidadDescontada: cantFinal
      });
    }
    if (esTomado && cantFinal > 0) {
      estadoBD.medicamentos = estadoBD.medicamentos.map(m =>
        m.id === toma.medicamento.id ? { ...m, stock: Math.max(0, (Number(m.stock) || 0) - cantFinal) } : m
      );
    }
    guardarEstado(estadoBD);
  },

  async deshacerTomaTransaccion(registroHistorial, cantRestituir, debeRestituir) {
    const estado = cargarEstado();
    if (debeRestituir && registroHistorial.medicamentoId) {
      estado.medicamentos = estado.medicamentos.map(m =>
        m.id === registroHistorial.medicamentoId ? { ...m, stock: (Number(m.stock) || 0) + cantRestituir } : m
      );
    }
    estado.historial = estado.historial.filter(h => h.id !== registroHistorial.id);
    guardarEstado(estado);
  },

  async vaciarHistorialConRestitucionTransaccion() {
    const estado = cargarEstado();
    const total = estado.historial.length;
    const sumas = {};
    for (const h of estado.historial) {
      if (h.estado === 'tomado' && h.medicamentoId) {
        sumas[h.medicamentoId] = (sumas[h.medicamentoId] || 0) + Math.max(1, Number(h.cantidadDescontada) || 1);
      }
    }
    estado.medicamentos = estado.medicamentos.map(m =>
      sumas[m.id] ? { ...m, stock: (Number(m.stock) || 0) + sumas[m.id] } : m
    );
    estado.historial = [];
    guardarEstado(estado);
    return total;
  },

  async depurarHistorialAnterior(corteIso) {
    const estado = cargarEstado();
    const antes = estado.historial.length;
    estado.historial = estado.historial.filter(h => String(h.horaTomada || '') >= corteIso);
    guardarEstado(estado);
    return antes - estado.historial.length;
  },

  async restaurarTodo(datos) {
    let nextMedId = 1;
    let nextHistId = 1;
    const medicamentos = (datos.medicamentos || []).map(m => {
      const id = Number.isInteger(m.id) && m.id > 0 ? m.id : nextMedId++;
      if (id >= nextMedId) nextMedId = id + 1;
      return { ...m, id };
    });
    const historial = (datos.historial || []).map(h => ({ ...h, id: nextHistId++ }));
    guardarEstado({
      paciente: datos.paciente?.[0] ? { ...datos.paciente[0], id: 1 } : null,
      medicamentos,
      historial,
      nextMedId,
      nextHistId
    });
  },

  async limpiarTodo() {
    guardarEstado({ paciente: null, medicamentos: [], historial: [], nextMedId: 1, nextHistId: 1 });
  }
};
