/**
 * Chequeo estático de sintaxis JSX/ESM (esbuild), reglas de seguridad CSP y límites de modularidad.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { transform } from 'esbuild';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const SCRIPTS_DIR = path.join(ROOT, 'scripts');
const MAX_LINEAS_MODULO = 500;

async function listarArchivos(dir, exts) {
  const salida = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      salida.push(...(await listarArchivos(full, exts)));
    } else if (exts.some(ext => entry.name.endsWith(ext))) {
      salida.push(full);
    }
  }
  return salida;
}

const archivos = [
  ...(await listarArchivos(SRC_DIR, ['.js', '.jsx'])),
  ...(await listarArchivos(SCRIPTS_DIR, ['.js', '.mjs']))
];

let errores = 0;

for (const archivo of archivos) {
  const rel = path.relative(ROOT, archivo);
  const codigo = await fs.readFile(archivo, 'utf8');
  const loader = archivo.endsWith('.jsx') ? 'jsx' : 'js';

  try {
    const res = await transform(codigo, { loader, format: 'esm', sourcefile: rel });
    if (res.warnings.length > 0) {
      res.warnings.forEach(w => console.warn(`⚠️ ${rel}: ${w.text}`));
    }
  } catch (err) {
    console.error(`❌ Error de sintaxis en ${rel}:`, err.message);
    errores++;
  }

  if (archivo.startsWith(SRC_DIR)) {
    const lineas = codigo.split('\n').length;
    if (lineas > MAX_LINEAS_MODULO) {
      console.error(`❌ Límite de modularidad excedido en ${rel}: ${lineas} líneas (máx ${MAX_LINEAS_MODULO})`);
      errores++;
    }
    if (/\bstyle=\{\{/.test(codigo)) {
      console.error(`❌ Estilo inline prohibido por CSP estricta en ${rel} (style={{...}})`);
      errores++;
    }
  }
}

if (errores > 0) {
  console.error(`\n❌ Lint/Check falló con ${errores} problema(s).\n`);
  process.exit(1);
}

console.log(`✅ Lint/Check completado: ${archivos.length} archivos verificados (sintaxis, CSP inline-style y modularidad <= ${MAX_LINEAS_MODULO} líneas).`);
