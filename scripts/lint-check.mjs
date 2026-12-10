/**
 * Chequeo estático de sintaxis JSX/ESM (esbuild), detección de identificadores sin declarar (acorn),
 * reglas de seguridad CSP y límites de modularidad.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { transform } from 'esbuild';
import * as acorn from 'acorn';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const SCRIPTS_DIR = path.join(ROOT, 'scripts');
const MAX_LINEAS_MODULO = 500;

const GLOBALES_PERMITIDOS = new Set([
  'window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'location', 'history',
  'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
  'cancelAnimationFrame', 'fetch', 'AbortController', 'AbortSignal', 'URL', 'URLSearchParams',
  'Blob', 'FileReader', 'TextEncoder', 'TextDecoder', 'Uint8Array', 'Uint16Array', 'Int32Array',
  'Array', 'Object', 'String', 'Number', 'Boolean', 'Date', 'Math', 'JSON', 'RegExp', 'Error',
  'Map', 'Set', 'WeakMap', 'WeakSet', 'Promise', 'Symbol', 'Reflect', 'Intl', 'CustomEvent',
  'BroadcastChannel', 'PublicKeyCredential', 'WebAssembly', 'crypto', 'btoa', 'atob', 'parseInt',
  'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent', 'undefined',
  'NaN', 'Infinity', 'globalThis', 'process', 'Buffer', 'arguments', 'React', 'import'
]);

function recolectarPatrones(patron, set) {
  if (!patron) return;
  switch (patron.type) {
    case 'Identifier': set.add(patron.name); break;
    case 'ObjectPattern': patron.properties.forEach(p => recolectarPatrones(p.type === 'RestElement' ? p.argument : p.value, set)); break;
    case 'ArrayPattern': patron.elements.forEach(el => recolectarPatrones(el, set)); break;
    case 'RestElement': recolectarPatrones(patron.argument, set); break;
    case 'AssignmentPattern': recolectarPatrones(patron.left, set); break;
    default: break;
  }
}

function verificarIdentificadoresDeclarados(jsCode) {
  const ast = acorn.parse(jsCode, { ecmaVersion: 'latest', sourceType: 'module' });
  const scopes = [new Set(GLOBALES_PERMITIDOS)];
  const noDeclarados = [];

  function recolectarHoisted(nodo, targetSet) {
    if (!nodo || typeof nodo !== 'object') return;
    if (Array.isArray(nodo)) { nodo.forEach(n => recolectarHoisted(n, targetSet)); return; }
    if (nodo.type === 'VariableDeclaration' && nodo.kind === 'var') {
      nodo.declarations.forEach(d => recolectarPatrones(d.id, targetSet));
    } else if (nodo.type === 'FunctionDeclaration' && nodo.id) {
      targetSet.add(nodo.id.name);
    } else if (nodo.type === 'ClassDeclaration' && nodo.id) {
      targetSet.add(nodo.id.name);
    } else if (nodo.type === 'ImportDeclaration') {
      nodo.specifiers.forEach(s => targetSet.add(s.local.name));
    } else if (nodo.type === 'FunctionExpression' || nodo.type === 'ArrowFunctionExpression') {
      return;
    }
    for (const [k, v] of Object.entries(nodo)) {
      if (k !== 'type' && k !== 'start' && k !== 'end') recolectarHoisted(v, targetSet);
    }
  }

  function declararBloque(stmts, scope) {
    if (!Array.isArray(stmts)) return;
    for (const st of stmts) {
      if (st?.type === 'VariableDeclaration' && st.kind !== 'var') {
        st.declarations.forEach(d => recolectarPatrones(d.id, scope));
      } else if (st?.type === 'ExportNamedDeclaration' && st.declaration) {
        declararBloque([st.declaration], scope);
      } else if (st?.type === 'ExportDefaultDeclaration' && st.declaration?.id) {
        scope.add(st.declaration.id.name);
      }
    }
  }

  function estaDeclarado(nombre) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(nombre)) return true;
    }
    return false;
  }

  recolectarHoisted(ast.body, scopes[0]);
  declararBloque(ast.body, scopes[0]);

  function visitar(nodo) {
    if (!nodo || typeof nodo !== 'object') return;
    if (Array.isArray(nodo)) { nodo.forEach(visitar); return; }

    switch (nodo.type) {
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const sc = new Set();
        if (nodo.id) sc.add(nodo.id.name);
        nodo.params.forEach(p => recolectarPatrones(p, sc));
        if (nodo.body?.type === 'BlockStatement') {
          recolectarHoisted(nodo.body.body, sc);
          declararBloque(nodo.body.body, sc);
        }
        scopes.push(sc);
        visitar(nodo.params);
        visitar(nodo.body);
        scopes.pop();
        return;
      }
      case 'BlockStatement': {
        const sc = new Set();
        declararBloque(nodo.body, sc);
        scopes.push(sc);
        visitar(nodo.body);
        scopes.pop();
        return;
      }
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        const sc = new Set();
        if (nodo.init?.type === 'VariableDeclaration') nodo.init.declarations.forEach(d => recolectarPatrones(d.id, sc));
        if (nodo.left?.type === 'VariableDeclaration') nodo.left.declarations.forEach(d => recolectarPatrones(d.id, sc));
        scopes.push(sc);
        visitar(nodo.init); visitar(nodo.left); visitar(nodo.test); visitar(nodo.update); visitar(nodo.right); visitar(nodo.body);
        scopes.pop();
        return;
      }
      case 'CatchClause': {
        const sc = new Set();
        if (nodo.param) recolectarPatrones(nodo.param, sc);
        if (nodo.body?.body) declararBloque(nodo.body.body, sc);
        scopes.push(sc);
        visitar(nodo.body);
        scopes.pop();
        return;
      }
      case 'ImportDeclaration':
      case 'ImportSpecifier':
      case 'ImportDefaultSpecifier':
      case 'ImportNamespaceSpecifier':
      case 'ExportSpecifier':
      case 'MetaProperty':
        return;
      case 'MemberExpression':
        visitar(nodo.object);
        if (nodo.computed) visitar(nodo.property);
        return;
      case 'Property':
        if (nodo.computed) visitar(nodo.key);
        visitar(nodo.value);
        return;
      case 'MethodDefinition':
      case 'PropertyDefinition':
        if (nodo.computed) visitar(nodo.key);
        visitar(nodo.value);
        return;
      case 'VariableDeclarator':
        visitar(nodo.init);
        return;
      case 'Identifier':
        if (!estaDeclarado(nodo.name)) noDeclarados.push(nodo.name);
        return;
      default:
        for (const [k, v] of Object.entries(nodo)) {
          if (k !== 'type' && k !== 'start' && k !== 'end') visitar(v);
        }
    }
  }

  visitar(ast);
  return Array.from(new Set(noDeclarados));
}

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
    const res = await transform(codigo, { loader, format: 'esm', jsx: 'transform', sourcefile: rel });
    if (res.warnings.length > 0) {
      res.warnings.forEach(w => console.warn(`⚠️ ${rel}: ${w.text}`));
    }
    if (archivo.startsWith(SRC_DIR)) {
      const faltantes = verificarIdentificadoresDeclarados(res.code);
      if (faltantes.length > 0) {
        console.error(`❌ Referencias sin declarar en ${rel}: ${faltantes.join(', ')}`);
        errores++;
      }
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

console.log(`✅ Lint/Check completado: ${archivos.length} archivos verificados (sintaxis, variables declaradas, CSP inline-style y modularidad <= ${MAX_LINEAS_MODULO} líneas).`);
