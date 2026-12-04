// Utilidades del e2e de escritorio: lanzar Electron real, sustituir diálogos nativos y verificar en disco.
import { _electron } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

export const aquí = path.dirname(fileURLToPath(import.meta.url));
export const raizDesktop = path.resolve(aquí, '..');
export const raizRepo = path.resolve(aquí, '..', '..', '..');
export const dormir = ms => new Promise(r => setTimeout(r, ms));

/** Resultados de los chequeos: cada uno con nombre; el script termina con código 1 si alguno falla */
export const resultados = [];
export function chequeo(nombre, ok, detalle = '') {
  resultados.push({ nombre, ok: !!ok, detalle });
  console.log(`${ok ? '  ok ' : ' FALLA'} ${nombre}${!ok && detalle ? ' -> ' + String(detalle).replace(/\s+/g, ' ').slice(0, 260) : ''}`);
  return !!ok;
}
export const paso = t => console.log(`\n== ${t}`);

const ejecutable = () => {
  const p = path.join(raizRepo, 'node_modules', 'electron', 'path.txt');
  const rel = fs.readFileSync(p, 'utf8').trim();
  return path.join(raizRepo, 'node_modules', 'electron', 'dist', rel);
};

/** Lanza la app real con un perfil (userData) propio. Devuelve { app, w, errores, cerrar() } */
export async function lanzar(userData, { env = {} } = {}) {
  const e = { ...process.env, ...env };
  delete e.ELECTRON_RUN_AS_NODE;
  const args = [raizDesktop, `--user-data-dir=${userData}`];
  if (process.platform === 'linux') args.push('--no-sandbox');
  const app = await _electron.launch({ executablePath: ejecutable(), args, env: e });
  const errores = [], i_dialogos = [];
  const w = await app.firstWindow();
  w.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) errores.push(m.text()); });
  w.on('pageerror', x => errores.push(String(x)));
  app.process().stderr?.on('data', d => { const s = String(d); if (/error|exception/i.test(s) && !/ERROR:.*(dbus|gpu|sandbox)/i.test(s)) errores.push('main: ' + s.trim()); });
  // window.confirm/alert de la página (Playwright los descartaría solos): se aceptan y se anotan
  w.on('dialog', d => { i_dialogos.push(d.message()); void d.accept(); });
  await w.waitForLoadState('load');
  await w.waitForSelector('header', { timeout: 15000 });
  await app.evaluate(({ dialog }) => {
    // Los diálogos nativos no se pueden pulsar: devuelven lo que la prueba encole en global.__cola
    const g = globalThis; g.__cola = { abrir: [], guardar: [] }; g.__dialogos = [];
    dialog.showOpenDialog = async (...a) => {
      const o = a[a.length - 1]; g.__dialogos.push({ tipo: 'abrir', opciones: o });
      const r = g.__cola.abrir.shift();
      return r ? { canceled: false, filePaths: Array.isArray(r) ? r : [r] } : { canceled: true, filePaths: [] };
    };
    dialog.showSaveDialog = async (...a) => {
      const o = a[a.length - 1]; g.__dialogos.push({ tipo: 'guardar', opciones: o });
      const r = g.__cola.guardar.shift();
      return r ? { canceled: false, filePath: r } : { canceled: true };
    };
  });
  const cerrar = async () => { try { await app.close(); } catch { /* ya cerrada */ } };
  return { app, w, errores, mensajes: i_dialogos, cerrar, userData };
}
export const encolarAbrir = (inst, ...r) => inst.app.evaluate((_, r) => { globalThis.__cola.abrir.push(...r); }, r);
export const encolarGuardar = (inst, ...r) => inst.app.evaluate((_, r) => { globalThis.__cola.guardar.push(...r); }, r);
export const dialogosVistos = inst => inst.app.evaluate(() => globalThis.__dialogos);

export function tmpDir(prefijo) { return fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), prefijo)); }
export const borrar = d => fs.rmSync(d, { recursive: true, force: true });
export const leer = f => fs.readFileSync(f, 'utf8');
export const existe = f => fs.existsSync(f);
export const temporales = d => { const o = []; const rec = x => { for (const n of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, n.name); if (n.isDirectory()) rec(p); else if (/\.tmp$/.test(n.name)) o.push(p); } }; try { rec(d); } catch { /* */ } return o; };

/** Texto de un proyecto de prueba (parte de la copia fija del core, con otro nombre) */
export function proyectoMd(nombre, { candado = null } = {}) {
  let t = fs.readFileSync(path.join(raizRepo, 'packages', 'core', 'test', 'fixtures', 'demo.md'), 'utf8');
  t = t.replace(/^# .*$/m, `# ${nombre}`).replace(/^- Proyecto: .*$/m, `- Proyecto: ${nombre}`);
  if (candado) t = t.replace(/^(- Versión de MDexa:.*)$/m, `$1\n- En edición: ${candado}`);
  return t;
}
export const sh = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });

/** Las descargas (<a download>) pasan por la sesión de Electron: se guardan solas en `dir` (sin diálogo nativo) y se anotan sus nombres */
export const capturarDescargas = (inst, dir) => inst.app.evaluate(({ session }, dir) => {
  const g = globalThis; g.__descargas = [];
  session.defaultSession.on('will-download', (_e, item) => {
    const p = dir + (dir.includes('\\') ? '\\' : '/') + item.getFilename(); item.setSavePath(p); g.__descargas.push(p);
  });
}, dir);
export const descargasVistas = inst => inst.app.evaluate(() => globalThis.__descargas);

/** Espera (con tope) a que `fn` devuelva algo verdadero; sondea cada 250 ms */
export async function esperar(fn, ms = 10000) {
  const fin = Date.now() + ms;
  for (;;) {
    try { const r = await fn(); if (r) return r; } catch { /* sigue intentando */ }
    if (Date.now() > fin) return false;
    await dormir(250);
  }
}
/** Ejecuta una sección: si lanza, queda registrada como falla y el resto sigue */
export async function seccion(nombre, fn) {
  paso(nombre);
  try { await fn(); } catch (e) { chequeo(`${nombre}: sin errores inesperados`, false, String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
}
export const textoPagina = w => w.evaluate(() => document.body.innerText);
/** Escribe "no atómico" (como un editor simple) o atómico (temporal + renombrar), desde fuera de la app */
export const escribirExterno = (ruta, texto, atomico) => {
  if (!atomico) return fs.writeFileSync(ruta, texto);
  const t = ruta + '.ext.tmp'; fs.writeFileSync(t, texto); fs.renameSync(t, ruta);
};
export const ahoraRenderer = w => w.evaluate(() => new Date().toISOString());
/** Procesos de Electron de este perfil que sigan vivos (para comprobar que no queda ninguno) */
export const procesosDe = userData => sh('ps', ['-axo', 'pid,command']).stdout.split('\n').filter(l => l.includes(userData));
