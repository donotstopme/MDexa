// Punto 6 (sólo macOS): repite 2, 3, 5 en otro volumen (imagen de disco APFS montada) y prueba que desaparezca a media sesión.
import fs from 'node:fs';
import path from 'node:path';
import { nueva } from './secciones-base.mjs';
import { seccionesPortafolio } from './secciones-portafolio.mjs';
import { seccionesApi } from './secciones-api.mjs';

const NOMBRE_VOL = 'MDexaPrueba';
const montado = () => fs.existsSync(`/Volumes/${NOMBRE_VOL}`);

export async function crearVolumen(ctx) {
  const dmg = path.join(ctx.base, 'mdexa.dmg');
  const c = ctx.L.sh('hdiutil', ['create', '-size', '50m', '-fs', 'APFS', '-volname', NOMBRE_VOL, dmg]);
  if (c.status !== 0) throw new Error('hdiutil create: ' + (c.stderr || c.stdout));
  const a = ctx.L.sh('hdiutil', ['attach', dmg + (dmg.endsWith('.dmg') ? '' : '.dmg'), '-nobrowse', '-mountpoint', `/Volumes/${NOMBRE_VOL}`]);
  if (a.status !== 0) throw new Error('hdiutil attach: ' + (a.stderr || a.stdout));
  return `/Volumes/${NOMBRE_VOL}`;
}
export function quitarVolumen(ctx) {
  if (montado()) { ctx.L.sh('hdiutil', ['detach', `/Volumes/${NOMBRE_VOL}`, '-force']); }
  if (montado()) ctx.L.sh('diskutil', ['unmount', 'force', `/Volumes/${NOMBRE_VOL}`]);
}

export async function seccionVolumen(ctx, { seccionesBase, seccionesCompartido }) {
  const { L } = ctx, { chequeo, seccion, esperar } = L;
  if (process.platform !== 'darwin') { console.log('\n== 6. Volumen distinto: se omite (sólo macOS: usa hdiutil)'); return; }
  if (process.env.MDEXA_E2E_VOLUMEN === '0') { console.log('\n== 6. Volumen distinto: omitido por MDEXA_E2E_VOLUMEN=0'); return; }
  let vol = null;
  try {
    vol = await crearVolumen(ctx);
    const raiz = path.join(vol, 'datos'); fs.mkdirSync(raiz);
    await L.paso?.('6. Repetición de 2, 3, 5 y 8 en un volumen distinto');
    const quiereOriginal = ctx.quiere;
    ctx.quiere = n => !ctx.solo || ctx.solo.has('6') || ctx.solo.has(String(n));
    if (!(ctx.solo && ctx.solo.has('6v'))) {   // 6v: sólo la desaparición del volumen
      await seccionesBase(ctx, { raiz, etiqueta: ' vol' });
      await seccionesPortafolio(ctx, { raiz, etiqueta: ' vol' });
      await seccionesApi(ctx, { raiz, etiqueta: ' vol' });
      await seccionesCompartido(ctx, { raiz, etiqueta: ' vol' });
    }
    ctx.quiere = quiereOriginal;

    /* ---- el volumen desaparece a media sesión ---- */
    await seccion('6. Desaparece el volumen en mitad de una sesión', async () => {
      const R = path.join(raiz, 'desaparece'); fs.mkdirSync(path.join(R, 'carp'), { recursive: true });
      for (const n of ['Uno', 'Dos']) fs.writeFileSync(path.join(R, 'carp', `${n}.md`), L.proyectoMd(n));
      fs.writeFileSync(path.join(R, 'Suelto.md'), L.proyectoMd('Suelto'));
      const i = await nueva(ctx, 'desaparece', R), { w } = i;
      await w.clock.install();
      await w.getByLabel('Portafolio').click();
      await L.encolarAbrir(i, path.join(R, 'carp')); await w.getByRole('button', { name: 'Agregar carpeta' }).first().click(); await L.dormir(700);
      await L.encolarAbrir(i, [path.join(R, 'Suelto.md')]); await w.getByRole('button', { name: 'Agregar archivos' }).first().click(); await L.dormir(700);
      await w.getByRole('tab', { name: 'Lista' }).click(); await L.dormir(300);
      await w.locator('select.ed.est').first().selectOption('Backlog');
      await esperar(() => ['carp/Uno.md', 'carp/Dos.md', 'Suelto.md'].some(f => /^- En edición:/m.test(L.leer(path.join(R, f)))), 8000);
      const escrito = ['carp/Uno.md', 'carp/Dos.md', 'Suelto.md'].map(f => L.leer(path.join(R, f)));
      const copia = escrito.slice();
      // fuera el volumen (detach forzado)
      const d = L.sh('hdiutil', ['detach', vol, '-force']);
      chequeo('6. el volumen se desmontó a la fuerza' + '', d.status === 0 && !montado(), (d.stderr || d.stdout).slice(0, 200));
      // la app sigue viva y reacciona
      await w.getByRole('tab', { name: 'Resumen' }).click().catch(() => {});
      await w.getByRole('button', { name: 'Refrescar' }).first().click().catch(() => {}); await L.dormir(1500);
      for (let k = 0; k < 6; k++) { await w.clock.fastForward('00:15'); await L.dormir(300); }
      const vivo = await w.evaluate(() => document.body.innerText.length > 0).catch(() => false);
      const t = await L.textoPagina(w).catch(() => '');
      chequeo('6. la app no se cae sin el volumen' + '', vivo);
      chequeo('6. los orígenes aparecen como "falta"/error por archivo (no se pierde el portafolio)', /No se encuentra|Falta|falta|no se alcanza|No se pudo/i.test(t) && /Mi portafolio/.test(t), t.slice(0, 500));
      await w.screenshot({ path: path.join(ctx.base, 'captura-6-sin-volumen.png') });
      // intentar editar sin volumen no lanza excepciones ni tumba nada
      await w.getByRole('tab', { name: 'Lista' }).click().catch(() => {}); await L.dormir(300);
      await w.locator('select.ed.est').first().selectOption('Planeado').catch(() => {}); await L.dormir(2000);
      const tE = await L.textoPagina(w).catch(() => '');
      chequeo('6. editar sin volumen avisa del error (no falla en silencio)', /No se pudo|ya no existe|no se encuentra|Sin permiso|No se alcanza/i.test(tE), tE.slice(0, 300));
      await w.screenshot({ path: path.join(ctx.base, 'captura-6-editar.png') });
      const aun = await w.evaluate(() => !!document.querySelector('header')).catch(() => false);
      chequeo('6. editar sin volumen no tumba la ventana' + '', aun);
      // vuelve el volumen
      const dmg = path.join(ctx.base, 'mdexa.dmg');
      const a = L.sh('hdiutil', ['attach', dmg, '-nobrowse', '-mountpoint', vol]);
      chequeo('6. el volumen vuelve a montarse' + '', a.status === 0 && montado(), (a.stderr || a.stdout).slice(0, 200));
      chequeo('6. lo ya escrito en el volumen sigue ahí, sin temporales' + '', ['carp/Uno.md', 'carp/Dos.md', 'Suelto.md'].every((f, k) => L.leer(path.join(R, f)) === copia[k]) && L.temporales(R).length === 0);
      await w.getByRole('button', { name: 'Refrescar' }).first().click().catch(() => {});
      for (let k = 0; k < 6; k++) { await w.clock.fastForward('00:15'); await L.dormir(300); }
      const t2 = await L.textoPagina(w).catch(() => '');
      chequeo('6. al volver el volumen la app se recupera y vuelve a ver los proyectos' + '', /Uno/.test(t2) && /Dos/.test(t2) && /Suelto/.test(t2), t2.slice(0, 300));
      const inesperados = i.errores.filter(e => !/^\s+at |Error occurred in handler/.test(e));
      chequeo('6. sin excepciones sin capturar al perder el volumen' + '', inesperados.length === 0, inesperados.join(' || '));
      await i.cerrar();
    });
  } catch (e) { chequeo('6. volumen: preparación', false, String(e)); }
  finally { quitarVolumen(ctx); }
}
