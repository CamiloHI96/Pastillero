/**
 * Puente biométrico nativo (Android BiometricPrompt / iOS FaceID-TouchID) con @aparajita/capacitor-biometric-auth.
 */
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';
import { esPlataformaNativa } from './entorno.js';

export async function esBiometriaNativaDisponible() {
  if (!esPlataformaNativa()) return false;
  try {
    const info = await BiometricAuth.checkBiometry();
    return Boolean(info?.isAvailable || info?.strongBiometryIsAvailable);
  } catch {
    return false;
  }
}

export async function autenticarBiometriaNativa(razon = 'Desbloquear Pastillero') {
  if (!esPlataformaNativa()) return false;
  try {
    const disponible = await esBiometriaNativaDisponible();
    if (!disponible) return false;
    await BiometricAuth.authenticate({
      reason: razon,
      cancelTitle: 'Usar PIN',
      allowDeviceCredential: false
    });
    return true;
  } catch (err) {
    console.warn('[Pastillero Biometría Nativa] Cancelada o fallida:', err);
    return false;
  }
}
