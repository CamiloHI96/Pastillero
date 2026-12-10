# 💊 Pastillero

**Tu organizador personal de medicamentos, 100% offline y privado: te avisa a la hora exacta con la app cerrada, protege tus datos médicos con candado en tu teléfono y guarda tu ficha de emergencia SOS.**

---

## ¿Qué es Pastillero y cómo funciona?

Pastillero funciona como una **caja organizadora de medicamentos dentro de tu celular**, pero con alarmas, control de inventario y protección de privacidad:

1. **Privacidad total sin servidores:** Tu perfil médico, alergias, tratamientos e historial se guardan únicamente dentro de tu teléfono (en **SQLite cifrado** con clave por dispositivo), bloqueados con tu **PIN de 4 dígitos** o **huella/rostro**.
2. **Recordatorios reales con la app cerrada:** Al configurar tus medicinas, la app programa alarmas locales en el teléfono que suenan y vibran aunque cierres la aplicación o no tengas internet, con **modo discreto** para no mostrar nombres de medicamentos en la pantalla bloqueada.
3. **Ficha de emergencia SOS (accesible sin PIN):** En caso de urgencia, el botón rojo **SOS** muestra tu tipo de sangre, alergias, medicamentos activos, llamada directa a tu contacto de confianza y un **código QR generado sin internet** para que el personal médico pueda escanear tu resumen clínico al instante.
4. **Organizador de horarios con IA (sin datos personales):** Puedes exportar únicamente tu lista de medicamentos en un archivo `.json` (sin nombre, sin alergias ni PIN) para pedirle a una IA (ChatGPT, Gemini, etc.) que ordene las tomas por momentos del día evitando choques entre fármacos.
5. **Cambio de celular sin perder datos:** Exportas una copia de seguridad portátil `.json` (plana o cifrada con contraseña **AES-GCM-256**), la envías a tu nuevo teléfono y la restauras al iniciar la app en segundos.

---

## ✨ Funciones principales

- **Inicio guiado en 3 pasos:** *Crear perfil y PIN*, *Importar copia (.json)* o *Probar en modo invitado* (con receta de ejemplo opcional).
- **Agenda diaria por momentos del día:** Organiza tus dosis en **En ayunas**, **Mañana**, **Mediodía**, **Tarde** y **Noche**, alerta si quedó una toma pendiente de una franja anterior y descuenta o restituye tu inventario al marcar **Tomar / Deshacer**.
- **Control de stock y duración:** Estima cuántos días reales te dura cada caja según tu frecuencia diaria y marca tratamientos temporales hasta su fecha final.
- **Seguridad clínica local:**
  - Base de datos **SQLite interna cifrada (SQLCipher)** y `android:allowBackup="false"` en Android.
  - PIN protegido con **PBKDF2-SHA-256 (100,000 iteraciones)**, bloqueo progresivo ante intentos fallidos, desbloqueo biométrico nativo y **modo discreto en logs**.
- **Accesibilidad:** **Letra Grande**, **Alto Contraste**, **Reducir Animaciones**, vista **Tarjetas | Lista rápida** y tema **Claro / Oscuro / Automático**.

---

## 📲 Descargar e instalar desde GitHub Releases

Todas las versiones compiladas se publican en:
👉 **[https://github.com/CamiloHI96/Pastillero/releases](https://github.com/CamiloHI96/Pastillero/releases)**

### 🤖 Para Android (`.apk`)
1. Abre **[Releases](https://github.com/CamiloHI96/Pastillero/releases)** desde tu celular y entra a la versión marcada como **Latest**.
2. En **Assets**, elige el APK según tu dispositivo:
   - **`Pastillero-vX.Y.Z-arm64-v8a.apk`** -> Celulares Android modernos (64 bits, el más ligero y recomendado para la mayoría).
   - **`Pastillero-vX.Y.Z-armeabi-v7a.apk`** -> Celulares Android antiguos o de 32 bits.
   - **`Pastillero-vX.Y.Z-x86_64.apk`** -> Emuladores de Android en PC (x86_64).
   - **`Pastillero-vX.Y.Z-universal.apk`** -> Compatible con todos si no sabes qué procesador usa tu teléfono.
3. Toca el archivo descargado; si Android solicita permiso para *"Instalar apps desconocidas"* en tu navegador o gestor de archivos, actívalo para completar la instalación.
   - *Si ya tenías instalada una versión firmada con la misma llave, se actualiza encima conservando tus datos.*
   - *Recomendación:* al abrir la app por primera vez, acepta **Notificaciones** y **Alarmas exactas** (y excluye Pastillero del ahorro agresivo de batería si tu teléfono es Xiaomi, Huawei o Samsung) para garantizar alertas puntuales con la pantalla apagada.

### 🍏 Para iOS / iPhone (`.ipa`)
1. En **[Releases](https://github.com/CamiloHI96/Pastillero/releases)** (o en *Actions -> Artifacts*), descarga **`Pastillero-vX.Y.Z-unsigned.ipa`**.
2. **Nota sobre iPhone:** por políticas de seguridad de Apple, Safari no instala archivos `.ipa` directamente tocando la descarga como en Android.
   - Este paquete se publica **sin firma (`unsigned`)**: para instalarlo en un iPhone físico debes cargarlo desde un PC o Mac mediante **AltStore** o **Sideloadly** con tu Apple ID (o firmarlo con certificado **Apple Developer** / **TestFlight** para distribución directa).

---

## 🏗️ Estructura del proyecto

```text
Pastillero/
├── package.json                     # Scripts de desarrollo, verificación, Capacitor y compilación APK
├── vite.config.js                   # Compilación web optimizada y CSP estricta en producción
├── capacitor.config.json            # Configuración nativa Android / iOS (SQLite cifrado y alarmas)
├── index.html                       # Documento HTML base con Content Security Policy (CSP)
├── .env.example                     # Plantilla opcional del repositorio para buscar actualizaciones
├── .github/workflows/
│   ├── ci.yml                       # Push a main -> lint, tests y compilación APK Debug Android
│   └── release.yml                  # Tags v* o Run workflow -> publica APK, version.json e IPA (iOS)
├── android/                         # Proyecto nativo Android (Gradle, permisos y SQLCipher)
├── ios/                             # Proyecto nativo iOS (Xcode y CocoaPods)
├── public/                          # Íconos de la app e inicializador síncrono de tema
├── scripts/
│   ├── lint-check.mjs               # Validación estática JSX/ESM, variables declaradas (acorn), CSP y líneas
│   ├── smoke-browser.mjs            # Prueba E2E en Chromium sobre dist/ (0 errores JS y navegación real)
│   └── test-pastillero-core.mjs     # Suite unitaria (horarios, BD, alarmas, QR offline y seguridad)
└── src/
    ├── App.jsx                      # Orquestador principal (bloqueo PIN, SOS y carga lazy de vistas)
    ├── index.css                    # Estilos Tailwind, accesibilidad visual e impresión clínica
    ├── db/                          # Capa única de datos (las vistas nunca acceden directo a BD)
    │   ├── sqliteStorage.js         # Motor nativo SQLite cifrado con SQLCipher
    │   ├── sqliteMappers.js         # Esquema SQL y mappers de filas/backups
    │   ├── webFallbackStorage.js    # Almacenamiento ligero para previsualización en navegador PC
    │   ├── repositorio.js           # Fachada CRUD y resincronización automática de alarmas
    │   └── operaciones.js           # Transacciones atómicas, copias .json portables y plan IA
    ├── platform/                    # Adaptadores hacia APIs nativas Android / iOS
    │   ├── entorno.js               # Detección de plataforma (Android / iOS / Web) y versión
    │   ├── archivos.js              # Exportación y compartido nativo (.json / .txt)
    │   ├── alarmas.js               # Programación idempotente de alarmas locales y modo discreto
    │   ├── biometriaNativa.js       # Huella / FaceID nativo
    │   └── actualizaciones.js       # Consulta segura de versiones nuevas en GitHub Releases
    ├── utils/                       # Lógica clínica pura (horarios, adherencia, historial, QR, crypto)
    └── components/                  # Vistas, tarjetas, skeleton clínico y modales (<dialog>)
        └── perfil/                  # Tarjetas de Perfil (SOS, datos, PIN, backups, updates, borrado y logs)
```

---

## 🛠️ Desarrollo local y compilación en PC

### Requisitos
- **Node.js 22+**
- Para compilar `.apk` Android localmente: **Java 17 (JDK)** y **Android SDK (API 34)**.

### Comandos principales

```bash
# 1. Instalar dependencias
npm install

# 2. Previsualizar interfaz en el navegador del PC
npm run dev

# 3. Ejecutar verificación estática y suite de pruebas
npm run lint && npm test

# 4. Compilar web, sincronizar Capacitor y generar el APK Debug
npm run android:debug
```

El instalador generado queda en `android/app/build/outputs/apk/debug/` (por arquitectura: `app-arm64-v8a-debug.apk`, `app-armeabi-v7a-debug.apk`, `app-x86_64-debug.apk` y `app-universal-debug.apk`). Para instalar por USB en un celular moderno (`arm64-v8a`):
```bash
adb install -r android/app/build/outputs/apk/debug/app-arm64-v8a-debug.apk
```

---

## 🚀 Publicación automática en GitHub

1. **Cada `git push` a `main`** ejecuta `.github/workflows/ci.yml`: corre `lint`, `test` y genera un APK Debug en **Actions -> Artifacts**.
2. **Al crear un tag (`git tag v0.0.1 && git push origin v0.0.1`) o pulsar *Run workflow* en Actions:**
   - Publica en **Releases** el `.apk` firmado (si configuraste `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASS`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASS` en GitHub Secrets) junto con `version.json`.
   - Si la variable `ENABLE_IOS_RELEASE` está en `true`, compila también en `macos-latest` **`Pastillero-vX.Y.Z-unsigned.ipa`** y lo adjunta en *Artifacts* y *Releases*.
