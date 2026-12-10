/**
 * Utilidades para autenticación biométrica (BiometricPrompt/FaceID nativo en Capacitor
 * y fallback WebAuthn en navegador web).
 */
import { esPlataformaNativa } from '../platform/entorno.js';
import { esBiometriaNativaDisponible, autenticarBiometriaNativa } from '../platform/biometriaNativa.js';

export async function esBiometriaDisponible() {
  if (esPlataformaNativa()) {
    return esBiometriaNativaDisponible();
  }
  if (
    typeof window !== 'undefined' &&
    window.PublicKeyCredential &&
    typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  ) {
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (e) {
      console.warn('[Pastillero Biometría] Error comprobando soporte:', e);
      return false;
    }
  }
  return false;
}

/**
 * Registra la biometría (huella / FaceID) en el dispositivo.
 * 
 * @param {string} usuarioNombre 
 * @returns {Promise<boolean>}
 */
export async function registrarBiometria(usuarioNombre = 'Paciente') {
  try {
    const disponible = await esBiometriaDisponible();
    if (!disponible) return false;

    if (esPlataformaNativa()) {
      const verificado = await autenticarBiometriaNativa('Activar desbloqueo biométrico en Pastillero');
      if (verificado && typeof localStorage !== 'undefined') {
        localStorage.setItem('pastillero_biometria_activada', 'true');
      }
      return verificado;
    }

    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);

    const userId = new Uint8Array(16);
    window.crypto.getRandomValues(userId);

    const publicKeyCredentialCreationOptions = {
      challenge,
      rp: {
        name: 'Pastillero App',
        id: window.location.hostname
      },
      user: {
        id: userId,
        name: usuarioNombre,
        displayName: usuarioNombre
      },
      pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required'
      },
      timeout: 60000,
      attestation: 'none'
    };

    const credential = await navigator.credentials.create({
      publicKey: publicKeyCredentialCreationOptions
    });

    if (credential) {
      localStorage.setItem('pastillero_biometria_activada', 'true');
      localStorage.setItem('pastillero_biometria_id', btoa(String.fromCharCode(...new Uint8Array(credential.rawId))));
      return true;
    }
    return false;
  } catch (error) {
    console.warn('[Pastillero Biometría] Registro cancelado o fallido:', error);
    return false;
  }
}

function bytesABase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function validarRespuestaBiometrica(assertion, challengeBytes) {
  const resp = assertion?.response;
  if (!resp) return false;

  if (resp.clientDataJSON) {
    const clientJson = JSON.parse(new TextDecoder().decode(new Uint8Array(resp.clientDataJSON)));
    const challengeEsperado = bytesABase64Url(challengeBytes);
    if (clientJson.type !== 'webauthn.get' || clientJson.challenge !== challengeEsperado) {
      return false;
    }
  }

  if (resp.authenticatorData) {
    const authData = new Uint8Array(resp.authenticatorData);
    if (authData.length < 33) return false;
    const flags = authData[32];
    const userVerified = (flags & 0x04) !== 0;
    if (!userVerified) return false;
  }

  return true;
}

/**
 * Solicita la huella dactilar o FaceID para desbloquear la aplicación y valida challenge + bandera UV.
 *
 * @returns {Promise<boolean>}
 */
export async function autenticarConBiometria() {
  try {
    const activada = localStorage.getItem('pastillero_biometria_activada') === 'true';
    if (!activada) return false;

    if (esPlataformaNativa()) {
      return autenticarBiometriaNativa('Desbloquear Pastillero');
    }

    const rawIdStr = localStorage.getItem('pastillero_biometria_id');
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);

    const requestOptions = {
      challenge,
      timeout: 60000,
      userVerification: 'required',
      rpId: window.location.hostname
    };

    if (rawIdStr) {
      const rawIdBytes = Uint8Array.from(atob(rawIdStr), c => c.charCodeAt(0));
      requestOptions.allowCredentials = [{
        id: rawIdBytes,
        type: 'public-key',
        transports: ['internal']
      }];
    }

    const assertion = await navigator.credentials.get({
      publicKey: requestOptions
    });

    return validarRespuestaBiometrica(assertion, challenge);
  } catch (error) {
    console.warn('[Pastillero Biometría] Verificación cancelada:', error);
    return false;
  }
}
