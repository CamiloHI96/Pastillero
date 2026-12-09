# Pastillero

Aplicación móvil privada y 100% offline (**Capacitor + React + Vite + SQLite Cifrado**) para recordatorios de medicamentos con alarmas locales, control de inventario y ficha médica de emergencia **SOS**.

## Características principales

- **Privacidad total y SQLite cifrado en el dispositivo:** Todos los datos (`paciente`, `medicamentos` e `historial`) se almacenan localmente en **SQLite cifrado (SQLCipher)** sin servidores propios ni telemetría.
- **Alarmas nativas con la app cerrada:** Programación local directa en Android/iOS (`@capacitor/local-notifications`) agrupada por horario y con **modo discreto** por defecto en pantalla bloqueada.
- **Portabilidad total con dos flujos `.json`:**
  1. **Planificador IA (`.json`):** Exportación limpia para organizar horarios en bloques del día (`En ayunas`, `Mañana`, `Mediodía`, `Tarde`, `Noche`) con auditoría automática de choques horarios.
  2. **Migración entre celulares (`.json`):** Copia de seguridad portable (plana o cifrada **AES-GCM-256**) con guardado/compartido nativo (`Filesystem` + `Share`) para pasar todos tus tratamientos a otro teléfono en 1 minuto.
- **Modo Emergencia SOS y QR Médico Offline:** Acceso rápido desde el encabezado o desde pantalla bloqueada por PIN (Bypass SOS), llamada/WhatsApp directo y **código QR 100% offline** para consulta médica.
- **Seguridad reforzada:** Bloqueo por PIN **PBKDF2-SHA-256 (100k iteraciones) + Salt**, bloqueo progresivo persistente, desbloqueo biométrico nativo (`BiometricPrompt` / FaceID), modo discreto en logs y `allowBackup=false` en Android.

## Compilación y uso rápido

```bash
# 1. Instalar dependencias
npm install

# 2. Previsualizar interfaz web en PC
npm run dev

# 3. Verificar sintaxis, seguridad y suite unitaria
npm run lint && npm test

# 4. Compilar y generar APK Debug para Android
npm run android:debug
```

El instalador generado queda en `android/app/build/outputs/apk/debug/app-debug.apk`.
