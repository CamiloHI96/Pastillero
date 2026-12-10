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

const GITHUB_HOST_REGEX = /^https:\/\/(github\.com|api\.github\.com|objects\.githubusercontent\.com|release-assets\.githubusercontent\.com)\//i;

export function construirUrlApiReleaseGithub(repo) {
  const limpio = normalizarRepoGithub(repo);
  return `https://api.github.com/repos/${limpio}/releases/latest`;
}

export function construirUrlReleasesGithub(repo) {
  const limpio = normalizarRepoGithub(repo);
  return `https://github.com/${limpio}/releases/latest`;
}

function seleccionarApkPrincipal(assets = [], fallbackUrl = '') {
  const apks = (Array.isArray(assets) ? assets : [])
    .filter(a => /\.apk$/i.test(String(a?.name || '')) && GITHUB_HOST_REGEX.test(String(a?.browser_download_url || '')))
    .map(a => ({
      nombre: String(a.name).slice(0, 120),
      url: String(a.browser_download_url).trim(),
      sha256: String(a.digest || '').replace(/^sha256:/i, '').slice(0, 128)
    }));
  const preferido = apks.find(a => /universal/i.test(a.nombre))
    || apks.find(a => /arm64/i.test(a.nombre))
    || apks[0];
  return {
    apkUrl: preferido?.url || fallbackUrl,
    sha256: preferido?.sha256 || '',
    apks
  };
}

/**
 * Consulta la última Release publicada vía API oficial de GitHub (CORS abierto, timeout 8s).
 */
export async function verificarActualizacionGithub(repoEntrada) {
  const repo = normalizarRepoGithub(repoEntrada);
  const url = construirUrlApiReleaseGithub(repo);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;

  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller?.signal
    });
    if (!resp.ok) {
      if (resp.status === 404) {
        throw new Error('Aún no hay una versión publicada en GitHub Releases.');
      }
      if (resp.status === 403) {
        throw new Error('GitHub limitó temporalmente las consultas. Intenta en unos minutos.');
      }
      throw new Error(`GitHub respondió con estado ${resp.status}.`);
    }

    const data = await resp.json();
    const versionRemota = String(data?.tag_name || data?.name || '').replace(/^v/i, '').trim();
    if (!versionRemota) {
      throw new Error('La Release en GitHub no especifica número de versión.');
    }

    const releasesUrl = construirUrlReleasesGithub(repo);
    const { apkUrl, sha256, apks } = seleccionarApkPrincipal(data?.assets, releasesUrl);
    const notasLimpias = String(data?.body || '').replace(/[#*`>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 280);

    return {
      repo,
      versionActual: APP_VERSION_ACTUAL,
      versionRemota,
      hayActualizacion: esVersionMayor(APP_VERSION_ACTUAL, versionRemota),
      apkUrl,
      sha256,
      apks,
      notas: notasLimpias
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al consultar GitHub.');
    }
    if (err?.name === 'TypeError' || /failed to fetch|network/i.test(String(err?.message || ''))) {
      throw new Error('Sin conexión a internet o GitHub no responde en este momento.');
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function abrirDescargaGithub(url) {
  return abrirEnlaceExternoPlataforma(url);
}
