/**
 * Verificación de actualizaciones desde GitHub Releases (solo lectura GET, timeout 8s, sin datos médicos).
 */
import { APP_VERSION_ACTUAL } from './entorno.js';
import { abrirEnlaceExternoPlataforma } from './archivos.js';

export const GITHUB_REPO_KEY = 'pastillero_github_repo';
export const DEFAULT_GITHUB_REPO = 'CamiloHI96/Pastillero';
const REPO_PATTERN = /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;

export function leerRepoGithubGuardado(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const guardado = storage?.getItem(GITHUB_REPO_KEY) || '';
  const desdeEnv = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_GITHUB_REPO || '' : '';
  return guardado || desdeEnv || DEFAULT_GITHUB_REPO;
}

export function normalizarRepoGithub(entrada) {
  let texto = String(entrada || '').trim();
  texto = texto.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  const partes = texto.split('/').filter(Boolean);
  if (partes.length >= 2) texto = `${partes[0]}/${partes[1]}`;
  if (!REPO_PATTERN.test(texto)) {
    throw new Error('Escribe el repositorio en formato usuario/repositorio (ej. miusuario/pastillero).');
  }
  return texto;
}

export function guardarRepoGithub(entrada, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const repo = normalizarRepoGithub(entrada);
  if (storage) storage.setItem(GITHUB_REPO_KEY, repo);
  return repo;
}

/**
 * Compara dos versiones semver (ej. "2.0.0" vs "2.1.0"); devuelve true si remota > actual.
 */
export function esVersionMayor(actual, remota) {
  const parse = (v) => String(v || '0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const a = parse(actual);
  const b = parse(remota);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const va = a[i] || 0;
    const vb = b[i] || 0;
    if (vb > va) return true;
    if (vb < va) return false;
  }
  return false;
}

export function construirUrlVersionGithub(repo) {
  const limpio = normalizarRepoGithub(repo);
  return `https://github.com/${limpio}/releases/latest/download/version.json`;
}

export function construirUrlReleasesGithub(repo) {
  const limpio = normalizarRepoGithub(repo);
  return `https://github.com/${limpio}/releases/latest`;
}

/**
 * Consulta version.json en GitHub Releases con timeout explícito de 8s.
 */
export async function verificarActualizacionGithub(repoEntrada) {
  const repo = normalizarRepoGithub(repoEntrada);
  const url = construirUrlVersionGithub(repo);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;

  try {
    const resp = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller?.signal
    });
    if (!resp.ok) {
      throw new Error(
        resp.status === 404
          ? 'No se encontró version.json en la última Release de GitHub.'
          : `GitHub respondió con estado ${resp.status}.`
      );
    }
    const data = await resp.json();
    const versionRemota = String(data?.version || '').trim();
    if (!versionRemota) {
      throw new Error('El archivo version.json remoto no especifica número de versión.');
    }
    const urlDescarga = String(data?.apkUrl || construirUrlReleasesGithub(repo)).trim();
    if (!/^https:\/\/(github\.com|objects\.githubusercontent\.com|release-assets\.githubusercontent\.com)\//i.test(urlDescarga)) {
      throw new Error('La URL de descarga del APK debe pertenecer a GitHub HTTPS.');
    }
    return {
      repo,
      versionActual: APP_VERSION_ACTUAL,
      versionRemota,
      hayActualizacion: esVersionMayor(APP_VERSION_ACTUAL, versionRemota),
      apkUrl: urlDescarga,
      sha256: String(data?.sha256 || '').slice(0, 128),
      notas: String(data?.notas || '').slice(0, 300)
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al consultar GitHub.');
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function abrirDescargaGithub(url) {
  return abrirEnlaceExternoPlataforma(url);
}
