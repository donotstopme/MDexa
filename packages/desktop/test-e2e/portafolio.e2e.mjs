#!/usr/bin/env node
/**
 * E2E de la app de ESCRITORIO REAL (Electron + Playwright) sobre archivos reales en disco.
 *
 *   npm run e2e -w @mdexa/desktop            (desde la raíz del repo; compila antes la app y el escritorio)
 *   MDEXA_E2E_SOLO=3,5 npm run e2e -w ...    (sólo algunos puntos del guion)
 *   MDEXA_E2E_VOLUMEN=0 ...                   (omite el volumen distinto de macOS)
 *
 * Genera sus propios datos en un directorio temporal (perfil de Electron por instancia), los borra al terminar y
 * termina con código 1 si algún chequeo falla. Los diálogos nativos se sustituyen desde la prueba (devuelven la ruta
 * elegida), de modo que se ejerce de verdad main.ts, archivos.ts y el almacén de escritorio de la app.
 * En Linux sin DISPLAY se relanza dentro de xvfb-run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as L from './lib.mjs';
import { seccionesPortafolio } from './secciones-portafolio.mjs';
import { seccionesApi } from './secciones-api.mjs';
import { seccionesBase } from './secciones-base.mjs';
import { seccionesCompartido } from './secciones-compartido.mjs';
import { seccionVolumen } from './secciones-volumen.mjs';

if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.MDEXA_E2E_XVFB) {
  const r = spawnSync('xvfb-run', ['-a', process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, MDEXA_E2E_XVFB: '1' } });
  if (r.error) { console.error('Sin DISPLAY y sin xvfb-run: instala xvfb (apt install xvfb) o define DISPLAY.'); process.exit(2); }
  process.exit(r.status ?? 1);
}

const solo = process.env.MDEXA_E2E_SOLO ? new Set(process.env.MDEXA_E2E_SOLO.split(',')) : null;
const quiere = n => !solo || solo.has(String(n));   // (se vuelve a asignar en ctx si hace falta)
const base = L.tmpDir('mdexa-e2e-');
const vivas = [];   // instancias lanzadas (para cerrarlas pase lo que pase)
const ctx = { base, quiere, solo, vivas, L, plataforma: process.platform };

const compilar = (args, cwd) => { const r = spawnSync('npm', args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' }); if (r.status !== 0) { console.error(r.stdout, r.stderr); process.exit(2); } };
if (!process.env.MDEXA_E2E_SIN_COMPILAR) { console.log('Compilando app y escritorio…'); compilar(['run', 'build', '-w', '@mdexa/app'], L.raizRepo); compilar(['run', 'build', '-w', '@mdexa/desktop'], L.raizRepo); }

let codigo = 0;
try {
  await seccionesBase(ctx);
  await seccionesPortafolio(ctx);
  await seccionesApi(ctx);
  await seccionesCompartido(ctx);
  if (quiere(6) || quiere('6v')) await seccionVolumen(ctx, { seccionesBase, seccionesCompartido });
} catch (e) { console.error(e); L.chequeo('el guion terminó sin excepciones', false, String(e)); }
finally {
  for (const i of ctx.vivas) await i.cerrar();
  await L.dormir(500);
  const huerfanos = ctx.vivas.flatMap(i => L.procesosDe(i.userData));
  L.chequeo('no quedan procesos de Electron de las pruebas', huerfanos.length === 0, huerfanos.join('\n'));
  if (process.env.MDEXA_E2E_CONSERVAR) console.log("Datos conservados en", base); else L.borrar(base);
  const malos = L.resultados.filter(r => !r.ok);
  console.log(`\n${L.resultados.length - malos.length}/${L.resultados.length} chequeos correctos`);
  for (const m of malos) console.log(` FALLA: ${m.nombre} ${m.detalle}`);
  codigo = malos.length ? 1 : 0;
}
process.exit(codigo);
