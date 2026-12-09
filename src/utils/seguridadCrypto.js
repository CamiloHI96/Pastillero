/**
 * Utilidades criptográficas nativas (Web Crypto API) para hashing de PIN (PBKDF2-SHA-256 + Salt),
 * control persistente de intentos fallidos y cifrado de respaldos .json (PBKDF2 + AES-GCM-256).
 */

export const PIN_HASH_KEY = 'pastillero_pin_hash';
export const PIN_LEGACY_KEY = 'pastillero_pin';
const PIN_LOCKOUT_KEY = 'pastillero_pin_lock_until';
export const PIN_ATTEMPTS_KEY = 'pastillero_pin_fallos';
const PIN_PBKDF2_ITERACIONES = 100000;
const ESCALON_ESPERAS_SEG = [30, 120, 300];

function bytesABase64(bytes) {
  let binario = '';
  for (let i = 0; i < bytes.length; i++) binario += String.fromCharCode(bytes[i]);
  return btoa(binario);
}

function base64ABytes(base64) {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

function obtenerCrypto() {
  return globalThis.crypto;
}

async function generarSaltBase64(longitud = 16) {
  const c = obtenerCrypto();
  const bytes = new Uint8Array(longitud);
  c.getRandomValues(bytes);
  return bytesABase64(bytes);
}

/**
 * Calcula hash SHA-256 rápido (legado) de `salt:pin` en Base64 usando Web Crypto API.
 */
export async function hashearPinConSalt(pin, saltBase64) {
  const c = obtenerCrypto();
  if (!c?.subtle) {
    throw new Error('Tu navegador no permite Web Crypto API en este contexto.');
  }
  const datos = new TextEncoder().encode(`${saltBase64}:${pin}`);
  const digest = await c.subtle.digest('SHA-256', datos);
  return bytesABase64(new Uint8Array(digest));
}

/**
 * Deriva hash PBKDF2-SHA-256 con 100,000 iteraciones para resistir fuerza bruta offline de PINs cortos.
 */
async function hashearPinPBKDF2(pin, saltBase64, iterations = PIN_PBKDF2_ITERACIONES) {
  const c = obtenerCrypto();
  if (!c?.subtle) {
    throw new Error('Tu navegador no permite Web Crypto API en este contexto.');
  }
  const baseKey = await c.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await c.subtle.deriveBits(
    { name: 'PBKDF2', salt: base64ABytes(saltBase64), iterations, hash: 'SHA-256' },
    baseKey,
    256
  );
  return bytesABase64(new Uint8Array(bits));
}

export function tienePinConfigurado(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false;
  return Boolean(storage.getItem(PIN_HASH_KEY) || storage.getItem(PIN_LEGACY_KEY));
}

/**
 * Valida y normaliza el PIN de 4 dígitos; lanza Error legible si no cumple el formato.
 */
export function validarFormatoPin(pin, mensajeError = 'El PIN debe tener exactamente 4 dígitos numéricos.') {
  const limpio = String(pin || '').trim();
  if (!/^\d{4}$/.test(limpio)) {
    throw new Error(mensajeError);
  }
  return limpio;
}

/**
 * Guarda el PIN hasheado con PBKDF2-SHA-256 + salt aleatorio y limpia legado/bloqueos previos.
 */
export async function guardarPinSeguro(pin, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const limpio = validarFormatoPin(pin);
  const salt = await generarSaltBase64(16);
  const hash = await hashearPinPBKDF2(limpio, salt, PIN_PBKDF2_ITERACIONES);
  const registro = { alg: 'PBKDF2-SHA-256', iterations: PIN_PBKDF2_ITERACIONES, salt, hash };
  if (storage) {
    storage.setItem(PIN_HASH_KEY, JSON.stringify(registro));
    storage.removeItem(PIN_LEGACY_KEY);
    storage.removeItem(PIN_LOCKOUT_KEY);
    storage.removeItem(PIN_ATTEMPTS_KEY);
  }
  return registro;
}

export function eliminarPinSeguro(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  storage.removeItem(PIN_HASH_KEY);
  storage.removeItem(PIN_LEGACY_KEY);
  storage.removeItem(PIN_LOCKOUT_KEY);
  storage.removeItem(PIN_ATTEMPTS_KEY);
}

/**
 * Verifica el PIN ingresado contra PBKDF2, SHA-256 legado o texto plano legado (auto-migrando a PBKDF2).
 */
export async function verificarPinSeguro(pinIngresado, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false;
  const limpio = String(pinIngresado || '').trim();
  if (!/^\d{4}$/.test(limpio)) return false;

  const rawHash = storage.getItem(PIN_HASH_KEY);
  if (rawHash) {
    try {
      const registro = JSON.parse(rawHash);
      if (registro?.salt && registro?.hash) {
        if (registro.alg === 'PBKDF2-SHA-256') {
          const hashCalculado = await hashearPinPBKDF2(limpio, registro.salt, registro.iterations || PIN_PBKDF2_ITERACIONES);
          return hashCalculado === registro.hash;
        }
        const hashLegado = await hashearPinConSalt(limpio, registro.salt);
        if (hashLegado === registro.hash) {
          await guardarPinSeguro(limpio, storage);
          return true;
        }
        return false;
      }
    } catch {
      return false;
    }
  }

  const legado = storage.getItem(PIN_LEGACY_KEY);
  if (legado && limpio === legado) {
    await guardarPinSeguro(limpio, storage);
    return true;
  }
  return false;
}

/**
 * Lee el estado persistido de bloqueo temporal y fallos acumulados (resiste recargas).
 */
export function obtenerEstadoBloqueoPin(storage = typeof localStorage !== 'undefined' ? localStorage : null, ahoraMs = Date.now()) {
  if (!storage) return { intentosFallidos: 0, segundosBloqueo: 0, escalon: 0 };
  const hasta = Number(storage.getItem(PIN_LOCKOUT_KEY) || 0);
  const segundosBloqueo = hasta > ahoraMs ? Math.ceil((hasta - ahoraMs) / 1000) : 0;
  if (hasta > 0 && segundosBloqueo === 0) storage.removeItem(PIN_LOCKOUT_KEY);

  let intentosFallidos = 0;
  let escalon = 0;
  try {
    const data = JSON.parse(storage.getItem(PIN_ATTEMPTS_KEY) || '{}');
    intentosFallidos = Math.max(0, Number(data.fallos) || 0);
    escalon = Math.max(0, Number(data.escalon) || 0);
  } catch {
    intentosFallidos = 0;
  }
  return { intentosFallidos, segundosBloqueo, escalon };
}

/**
 * Registra un intento fallido de PIN y aplica espera progresiva (30s -> 120s -> 300s) cada 5 fallos.
 */
export function registrarIntentoFallidoPin(storage = typeof localStorage !== 'undefined' ? localStorage : null, ahoraMs = Date.now(), maxIntentos = 5) {
  const actual = obtenerEstadoBloqueoPin(storage, ahoraMs);
  const fallos = actual.intentosFallidos + 1;
  let segundosBloqueo = 0;
  let nuevoEscalon = actual.escalon;
  let fallosPersistir = fallos;

  if (fallos >= maxIntentos) {
    const idx = Math.min(ESCALON_ESPERAS_SEG.length - 1, actual.escalon);
    segundosBloqueo = ESCALON_ESPERAS_SEG[idx];
    nuevoEscalon = actual.escalon + 1;
    fallosPersistir = 0;
    if (storage) {
      storage.setItem(PIN_LOCKOUT_KEY, String(ahoraMs + segundosBloqueo * 1000));
    }
  }

  if (storage) {
    storage.setItem(PIN_ATTEMPTS_KEY, JSON.stringify({ fallos: fallosPersistir, escalon: nuevoEscalon }));
  }

  return {
    intentosFallidos: fallosPersistir,
    bloqueoActivado: segundosBloqueo > 0,
    segundosBloqueo,
    escalon: nuevoEscalon
  };
}

export function limpiarBloqueoPin(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  storage.removeItem(PIN_LOCKOUT_KEY);
  storage.removeItem(PIN_ATTEMPTS_KEY);
}

async function derivarClaveAesGcm(password, saltBytes, uso) {
  const c = obtenerCrypto();
  if (!c?.subtle) {
    throw new Error('Tu navegador requiere HTTPS o localhost para cifrar copias de seguridad.');
  }
  const baseKey = await c.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return c.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    [uso]
  );
}

/**
 * Cifra un objeto de respaldo con contraseña usando PBKDF2 + AES-GCM-256.
 */
export async function cifrarBackupConClave(backupObj, password) {
  const clave = String(password || '');
  if (clave.length < 4) {
    throw new Error('La contraseña de cifrado debe tener al menos 4 caracteres.');
  }
  const c = obtenerCrypto();
  const saltBytes = c.getRandomValues(new Uint8Array(16));
  const ivBytes = c.getRandomValues(new Uint8Array(12));
  const key = await derivarClaveAesGcm(clave, saltBytes, 'encrypt');
  const textoPlano = new TextEncoder().encode(JSON.stringify(backupObj));
  const cifradoBuf = await c.subtle.encrypt({ name: 'AES-GCM', iv: ivBytes }, key, textoPlano);

  return {
    app: 'Pastillero',
    version: '1.6.0',
    cifrado: true,
    alg: 'PBKDF2-AES-GCM-256',
    fechaExportacion: new Date().toISOString(),
    salt: bytesABase64(saltBytes),
    iv: bytesABase64(ivBytes),
    payload: bytesABase64(new Uint8Array(cifradoBuf))
  };
}

/**
 * Descifra un respaldo cifrado con AES-GCM-256 y devuelve su objeto JSON interno.
 */
export async function descifrarBackupConClave(contenidoCifrado, password) {
  const c = obtenerCrypto();
  try {
    const saltBytes = base64ABytes(contenidoCifrado.salt);
    const ivBytes = base64ABytes(contenidoCifrado.iv);
    const payloadBytes = base64ABytes(contenidoCifrado.payload);
    const key = await derivarClaveAesGcm(String(password || ''), saltBytes, 'decrypt');
    const planoBuf = await c.subtle.decrypt({ name: 'AES-GCM', iv: ivBytes }, key, payloadBytes);
    return JSON.parse(new TextDecoder().decode(planoBuf));
  } catch {
    throw new Error('Contraseña incorrecta o archivo de respaldo dañado.');
  }
}

export function esBackupCifrado(contenido) {
  return Boolean(contenido && contenido.cifrado === true && contenido.salt && contenido.iv && contenido.payload);
}
