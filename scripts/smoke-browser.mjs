/**
 * Prueba E2E ligera en Chromium headless sobre el build real de dist/:
 * Verifica arranque sin pantalla negra, 0 excepciones JS, bienvenida en 3 botones y navegación entre pestañas.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const CHROME_CANDIDATES = [
  '/home/camilohi/.cache/ms-playwright/chromium-1194/chrome-linux/chrome',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome'
];

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};

async function buscarChrome() {
  for (const ruta of CHROME_CANDIDATES) {
    try {
      await fs.access(ruta);
      return ruta;
    } catch {
      // continuar buscando
    }
  }
  return null;
}

function iniciarServidorEstatico() {
  const server = http.createServer(async (req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    let target = path.join(DIST_DIR, rel);
    try {
      const stat = await fs.stat(target);
      if (stat.isDirectory()) target = path.join(target, 'index.html');
    } catch {
      target = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(target);
    res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
    res.end(await fs.readFile(target));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function abrirCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let idSeq = 1;
  const pendientes = new Map();
  const excepciones = [];
  const erroresConsola = [];

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pendientes.has(msg.id)) {
      const { resolve, reject } = pendientes.get(msg.id);
      pendientes.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      excepciones.push(msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'JS Error');
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      erroresConsola.push(msg.params.args?.map(a => a.value || a.description).join(' '));
    }
  });

  const call = (method, params = {}) => {
    const id = idSeq++;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pendientes.set(id, { resolve, reject }));
  };

  return { ws, call, excepciones, erroresConsola };
}

const chromeBin = await buscarChrome();
if (!chromeBin) {
  console.log('⚠️ Chromium local no encontrado; smoke browser omitido.');
  process.exit(0);
}

const { server, port } = await iniciarServidorEstatico();
const userDataDir = await fs.mkdtemp('/tmp/pastillero-smoke-');
const debugPort = 9229 + Math.floor(Math.random() * 500);
const chrome = spawn(chromeBin, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${userDataDir}`,
  'about:blank'
], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 30; i++) {
    try {
      const list = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(r => r.json());
      target = list.find(t => t.type === 'page');
      if (target) break;
    } catch {
      await new Promise(r => setTimeout(r, 150));
    }
  }
  assert.ok(target?.webSocketDebuggerUrl, 'No se pudo conectar a Chromium CDP');

  const cdp = await abrirCdp(target.webSocketDebuggerUrl);
  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  await cdp.call('Page.navigate', { url: `http://127.0.0.1:${port}/` });

  const esperarTexto = async (texto) => {
    const objetivo = texto.toLowerCase();
    for (let i = 0; i < 40; i++) {
      const res = await cdp.call('Runtime.evaluate', { expression: 'document.body.innerText', returnByValue: true });
      const contenido = String(res?.result?.value || '');
      if (contenido.toLowerCase().includes(objetivo)) return contenido;
      await new Promise(r => setTimeout(r, 100));
    }
    const ultimo = await cdp.call('Runtime.evaluate', { expression: 'document.body.innerText', returnByValue: true });
    throw new Error(`No apareció "${texto}". Pantalla actual: ${String(ultimo?.result?.value || '').slice(0, 200)}`);
  };

  const clicarPorTexto = async (texto) => {
    await cdp.call('Runtime.evaluate', {
      expression: `(() => {
        const els = Array.from(document.querySelectorAll('button'));
        const btn = els.find(el => el.innerText.includes(${JSON.stringify(texto)}));
        if (!btn) throw new Error('Botón no encontrado: ' + ${JSON.stringify(texto)});
        btn.click();
      })()`,
      awaitPromise: false
    });
  };

  const bienvenida = await esperarTexto('Bienvenido a Pastillero');
  assert.ok(bienvenida.includes('Crear mi perfil y PIN'));
  assert.ok(bienvenida.includes('Importar copia (.json)'));
  assert.ok(bienvenida.includes('Probar en modo invitado'));

  await clicarPorTexto('Probar en modo invitado');
  await esperarTexto('Tu Plan de Hoy');

  await clicarPorTexto('Cargar receta de ejemplo');
  await esperarTexto('Omeprazol (Ejemplo)');

  const scrollRes = await cdp.call('Runtime.evaluate', {
    expression: `(() => {
      window.scrollTo(0, 300);
      return {
        scrollY: window.scrollY,
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        overflowX: document.documentElement.scrollWidth <= window.innerWidth
      };
    })()`,
    returnByValue: true
  });
  assert.ok(scrollRes?.result?.value?.scrollY > 0, `Scroll vertical bloqueado: ${JSON.stringify(scrollRes?.result?.value)}`);
  assert.equal(scrollRes?.result?.value?.overflowX, true, 'Detectado desbordamiento horizontal');

  await clicarPorTexto('Medicamentos');
  const vistaMeds = await esperarTexto('Organizar horarios por momentos del día');
  assert.ok(!vistaMeds.includes('Alarmas automáticas en este teléfono'));

  await clicarPorTexto('Historial');
  await esperarTexto('Resumen Médico');

  await clicarPorTexto('Perfil');
  const vistaPerfilLower = (await esperarTexto('5. Actualizaciones (GitHub)')).toLowerCase();
  assert.ok(vistaPerfilLower.includes('6. borrar datos'));
  assert.ok(vistaPerfilLower.indexOf('5. actualizaciones (github)') < vistaPerfilLower.indexOf('6. borrar datos'));

  const backRegresoHoy = await cdp.call('Runtime.evaluate', {
    expression: 'Boolean(window.__pastilleroBackHandler && window.__pastilleroBackHandler())',
    returnByValue: true
  });
  assert.equal(backRegresoHoy?.result?.value, true);
  await esperarTexto('Tu Plan de Hoy');

  assert.deepEqual(cdp.excepciones, [], `Excepciones JS en navegador: ${cdp.excepciones.join('; ')}`);
  assert.deepEqual(cdp.erroresConsola, [], `Errores consola en navegador: ${cdp.erroresConsola.join('; ')}`);

  cdp.ws.close();
  console.log('✅ Smoke Browser Chromium OK: bienvenida en 3 botones, modo demo, Hoy, Medicamentos, Historial y Perfil sin errores JS.');
} finally {
  chrome.kill('SIGKILL');
  server.close();
  await fs.rm(userDataDir, { recursive: true, force: true }).catch(() => {});
}
