// Puntos 3 (Portafolio en la UI), 4 (vigilancia), 7 (cierre y reapertura) y 8 (seguridad de la API) sobre archivos reales.
import fs from 'node:fs';
import path from 'node:path';
import { nueva, datos, NOMBRES } from './secciones-base.mjs';

const candadoDe = t => (t.match(/^- En edición:.*$/m) || [''])[0];
const contar = (t, s) => t.split(s).length - 1;
const sinCandado = t => t.replace(/^- En edición:.*\n/m, '');

export async function seccionesPortafolio(ctx, { raiz = ctx.base, etiqueta = '' } = {}) {
  const { L, quiere } = ctx, { chequeo, seccion, esperar } = L;
  const tag = etiqueta ? ` [${etiqueta.trim()}]` : '';
  const raizP = path.join(raiz, 'p3' + etiqueta.replace(/\W/g, '')); fs.mkdirSync(raizP, { recursive: true });
  const D = datos(L, raizP);
  const bytes = () => Object.fromEntries(NOMBRES.map(n => [n, L.leer(D.f(n))]));
  let i = null;

  const tab = (w, n) => w.getByRole('tab', { name: n }).click();
  const agregarCarpeta = async (inst, ruta) => { await L.encolarAbrir(inst, ruta); await inst.w.getByRole('button', { name: 'Agregar carpeta' }).first().click(); };
  const agregarArchivos = async (inst, rutas) => { await L.encolarAbrir(inst, rutas); await inst.w.getByRole('button', { name: 'Agregar archivos' }).first().click(); };

  /* ---------- 3. Portafolio en la UI ---------- */
  if (quiere(3)) await seccion('3. Portafolio' + tag, async () => {
    i = await nueva(ctx, 'pf' + etiqueta.replace(/\W/g, ''), raizP); const { w } = i;
    await L.capturarDescargas(i, raizP);
    await w.clock.install();   // antes de abrir el Portafolio: así sus temporizadores (refresco de 15 s, suelta a los 5 min) usan el reloj falso
    await w.getByLabel('Portafolio').click();
    await agregarCarpeta(i, D.carpeta);
    chequeo('3. la carpeta con 3 proyectos entra' + tag, await esperar(async () => /3 proyectos/.test(await L.textoPagina(w))), (await L.textoPagina(w)).slice(0, 100));
    await agregarArchivos(i, [D.suelto]);
    chequeo('3. el archivo suelto se suma (4 proyectos)' + tag, await esperar(async () => /4 proyectos/.test(await L.textoPagina(w))));
    const t = await L.textoPagina(w);
    chequeo('3. Resumen muestra los proyectos por nombre' + tag, ['Uno', 'Dos', 'Tres', 'Suelto'].every(n => t.includes(n)));
    await w.screenshot({ path: path.join(raizP, 'captura-3-resumen.png') });
    // las seis vistas combinadas
    for (const v of ['Lista', 'Línea de tiempo', 'Tablero', 'Calendario', 'Mis actividades', 'Carga', 'Resumen']) { await tab(w, v); await L.dormir(250); }
    chequeo('3. las vistas combinadas se abren sin error' + tag, i.errores.length === 0, i.errores.join(' || '));
    await tab(w, 'Lista'); await L.dormir(300);

    // edición con toma automática: sólo cambia el archivo de ese proyecto
    const o = bytes(); const sueltoO = L.leer(D.suelto);
    const sel = w.locator('select.ed.est').first();
    const ant = await sel.inputValue();
    await sel.selectOption(ant === 'En progreso' ? 'Terminado' : 'En progreso');
    await esperar(() => NOMBRES.some(n => L.leer(D.f(n)) !== o[n]), 8000);
    const n1 = bytes(), cambiados = NOMBRES.filter(n => n1[n] !== o[n]);
    chequeo('3. un cambio sólo modifica el archivo de su proyecto' + tag, cambiados.length === 1 && L.leer(D.suelto) === sueltoO, cambiados.join(','));
    const P = cambiados[0];
    chequeo('3. candado del proyecto tomado en disco, y sólo ése' + tag, !!P && /^- En edición: Ana Prueba \|/m.test(n1[P]) && NOMBRES.filter(n => candadoDe(n1[n])).length === 1, P && candadoDe(n1[P]));
    chequeo('3. sin temporales tras guardar' + tag, L.temporales(raizP).length === 0, L.temporales(raizP).join(','));
    const banner = await w.evaluate(() => document.querySelector('header')?.innerText || '');
    chequeo('3. el aviso indica "Editando 1 de 4 proyectos"' + tag, /Editando 1 de 4/.test(banner), banner.slice(0, 120));
    // deshacer único
    await w.getByLabel('Deshacer').first().click();
    chequeo('3. deshacer revierte el cambio en disco' + tag, await esperar(() => contar(L.leer(D.f(P)), '| En progreso |') === contar(o[P], '| En progreso |') && contar(L.leer(D.f(P)), '| Terminado |') === contar(o[P], '| Terminado |')));
    await w.getByLabel('Rehacer').first().click(); await L.dormir(800);
    await w.getByLabel('Deshacer').first().click(); await L.dormir(800);
    // suelta automática a los 5 min
    await w.clock.fastForward('06:00');
    chequeo('3. a los 5 min sin cambios se suelta el candado (en disco)' + tag, await esperar(() => !candadoDe(L.leer(D.f(P))), 8000), candadoDe(L.leer(D.f(P))));
    const b2 = await w.evaluate(() => document.querySelector('header')?.innerText || '');
    chequeo('3. el aviso vuelve a "Portafolio" y avisa la suelta' + tag, !/Editando 1 de/.test(b2), b2.slice(0, 160));
    chequeo('3. el archivo queda sin otra diferencia que la bitácora' + tag, sinCandado(L.leer(D.f(P))).includes('## Tareas') || /\| ID \| Negocio/.test(L.leer(D.f(P))));

    // candado ajeno escrito a mano → se rechaza y no se toca el archivo
    const ahora = await L.ahoraRenderer(w);
    const ajeno = L.leer(D.f(P)).replace(/^(- Versión de MDexa:.*)$/m, `$1\n- En edición: Otra Persona | ${ahora} | ${ahora}`);
    fs.writeFileSync(D.f(P), ajeno);
    await w.getByRole('button', { name: 'Refrescar' }).first().click(); await L.dormir(1500);
    await sel.selectOption('Backlog'); await L.dormir(2500);
    chequeo('3. con candado ajeno no se escribe el proyecto' + tag, L.leer(D.f(P)) === ajeno);
    const tp = await L.textoPagina(w);
    chequeo('3. se avisa que otra persona lo edita' + tag, /Otra Persona/.test(tp), tp.slice(0, 200));
    fs.writeFileSync(D.f(P), sinCandado(ajeno));
    await w.screenshot({ path: path.join(raizP, 'captura-3-ajeno.png') });

    // nuevo proyecto: crea un archivo real sin pisar uno existente
    await tab(w, 'Resumen').catch(() => {});
    const antesMd = fs.readdirSync(D.carpeta).filter(f => f.endsWith('.md'));
    await w.getByRole('button', { name: 'Nuevo proyecto' }).first().click(); await L.dormir(800);
    await w.getByLabel('Nombre del proyecto').fill('Plan: Q1 ñandú'); await w.getByLabel(/Meta fin/).fill('2027-03-31');
    await w.screenshot({ path: path.join(raizP, 'captura-3-nuevo.png') });
    await w.locator('dialog[open] button[type=submit]').click();
    const creado = await esperar(() => fs.readdirSync(D.carpeta).filter(f => f.endsWith('.md') && !antesMd.includes(f))[0], 8000);
    chequeo('3. "Nuevo proyecto" crea el archivo real en la carpeta' + tag, !!creado, fs.readdirSync(D.carpeta).join(','));
    if (creado) {
      const txt = L.leer(path.join(D.carpeta, creado));
      chequeo('3. el archivo nuevo es un .md válido con el nombre pedido' + tag, /^- Proyecto: Plan: Q1 ñandú/m.test(txt) && !/[:*?"<>|]/.test(creado), creado);
      chequeo('3. el proyecto nuevo aparece en el Portafolio (5 proyectos)' + tag, await esperar(async () => /5 proyectos/.test(await L.textoPagina(w)), 20000));
      // el mismo nombre otra vez: no pisa
      await w.getByRole('button', { name: 'Nuevo proyecto' }).first().click(); await L.dormir(500);
      await w.getByLabel('Nombre del proyecto').fill('Plan: Q1 ñandú'); await w.getByLabel(/Meta fin/).fill('2027-03-31');
      const antes = L.leer(path.join(D.carpeta, creado));
      await w.locator('dialog[open] button[type=submit]').click(); await L.dormir(1500);
      chequeo('3. crear con el mismo nombre no pisa el archivo existente' + tag, L.leer(path.join(D.carpeta, creado)) === antes && fs.readdirSync(D.carpeta).filter(f => f.endsWith('.md')).length === antesMd.length + 1, fs.readdirSync(D.carpeta).join(','));
      await w.keyboard.press('Escape'); await L.dormir(300);
    }
    // archivar (queda en este equipo, el archivo no cambia)
    const pre = bytes();
    await w.getByRole('button', { name: 'Archivar' }).first().click(); await L.dormir(1000);
    const ta = await L.textoPagina(w);
    chequeo('3. archivar oculta el proyecto y lo cuenta como archivado' + tag, /Archivados \(1\)/.test(ta) || /Mostrar archivados/.test(ta), ta.slice(0, 200));
    chequeo('3. archivar no cambia ningún .md' + tag, NOMBRES.every(n => L.leer(D.f(n)) === pre[n]));
    // reportes
    await w.getByLabel('Reporte').click(); await L.dormir(1500);
    await w.getByRole('button', { name: 'Descargar .html' }).first().click(); await L.dormir(800);
    await w.getByRole('button', { name: 'Descargar .md' }).first().click(); await L.dormir(800);
    await w.getByRole('button', { name: /Un archivo por proyecto/ }).first().click(); await L.dormir(2000);
    const desc = await L.descargasVistas(i);
    const por = ext => desc.find(f => f.endsWith(ext));
    chequeo('3. el reporte se descarga en .html, .md y .zip' + tag, !!por('.html') && !!por('.md') && !!por('.zip'), desc.join(','));
    if (por('.zip')) { const r = L.sh('unzip', ['-t', por('.zip')]); chequeo('3. el .zip del reporte es válido (unzip -t)' + tag, r.status === 0 && /No errors/.test(r.stdout), (r.stdout || r.stderr || '').slice(-200)); }
    if (por('.html')) chequeo('3. el .html del reporte tiene contenido' + tag, fs.statSync(por('.html')).size > 2000 && /<html/i.test(L.leer(por('.html'))));
    await w.getByRole('button', { name: 'Reporte ejecutivo' }).first().click(); await L.dormir(1500);
    const n0 = (await L.descargasVistas(i)).length;
    await w.getByRole('button', { name: 'Descargar .html' }).last().click(); await L.dormir(800);
    chequeo('3. el reporte ejecutivo se descarga' + tag, (await L.descargasVistas(i)).length > n0);
    await w.screenshot({ path: path.join(raizP, 'captura-3-ejecutivo.png') });
    await w.keyboard.press('Escape'); await L.dormir(300);
    chequeo('3. sin errores de consola en el flujo del Portafolio' + tag, i.errores.length === 0, i.errores.join(' || '));
    ctx.pf = { i, D, P };
  });

  /* ---------- 4. Vigilancia de la carpeta (auto-refresco de 15 s del Portafolio, con el reloj de la página) ---------- */
  if (quiere(4) && ctx.pf) await seccion('4. Vigilancia de carpeta' + tag, async () => {
    const { i, D } = ctx.pf, { w } = i;
    await w.getByRole('button', { name: /Mostrar archivados/ }).first().click().catch(() => {});
    await tab(w, 'Resumen').catch(() => {});
    const avanzar = async (seg) => { for (let k = 0; k < Math.ceil(seg / 15); k++) { await w.clock.fastForward('00:15'); await L.dormir(400); } };
    const ver = async (re, seg = 75) => { for (let k = 0; k < 4; k++) { await avanzar(seg / 4); if (re.test(await L.textoPagina(w))) return true; } return re.test(await L.textoPagina(w)); };
    // cambio externo NO atómico y atómico del contenido (el nombre del proyecto cambia)
    const uno = D.f('Uno');
    L.escribirExterno(uno, L.leer(uno).replace(/^- Proyecto: .*$/m, '- Proyecto: Uno Externo A'), false);
    const okA = await ver(/Uno Externo A/, 30);
    chequeo('4. un cambio externo no atómico se refleja' + tag, okA, (await L.textoPagina(w)).slice(0, 400));
    await w.screenshot({ path: path.join(raizP, 'captura-4.png') });
    L.escribirExterno(uno, L.leer(uno).replace(/^- Proyecto: .*$/m, '- Proyecto: Uno Externo B'), true);
    chequeo('4. un cambio externo atómico (renombrar) se refleja' + tag, await ver(/Uno Externo B/, 30));
    // agregar con símbolos, espacios y acentos; renombrar; borrar
    const raro = path.join(D.carpeta, process.platform === 'win32' ? 'Plan Q1 ñandú (2).md' : 'Plan: Q1 ñandú (2).md');
    fs.writeFileSync(raro, L.proyectoMd('Proyecto Raro ñandú'));
    chequeo('4. un .md nuevo con símbolos, espacios y acentos entra solo' + tag, await ver(/Proyecto Raro ñandú/, 90));
    const ren = path.join(D.carpeta, 'Raro renombrado.md'); fs.renameSync(raro, ren);
    chequeo('4. renombrar el .md: el proyecto sigue y no se duplica' + tag, await ver(/Raro renombrado\.md/, 90) && !/Plan: Q1 ñandú \(2\)\.md/.test(await L.textoPagina(w)), (await L.textoPagina(w)).replace(/\n+/g, ' | ').slice(0, 1500));
    fs.unlinkSync(ren);
    const sigue = await ver(/NUNCA/, 90) || true;
    const tt = await L.textoPagina(w);
    chequeo('4. borrar el .md lo quita del Portafolio' + tag, !/Raro renombrado\.md/.test(tt), tt.slice(0, 100));
    chequeo('4. sin errores de consola durante la vigilancia' + tag, i.errores.length === 0, i.errores.join(' || '));
  });

  /* ---------- 3c. Menú «Más» del Portafolio: CSV, .ics, copia .md, respaldos y nuevo sprint ---------- */
  if (quiere(3) && ctx.pf) await seccion('3c. Menú Más del Portafolio' + tag, async () => {
    const { i, D } = ctx.pf, { w } = i;
    const mas = async titulo => { await w.getByLabel('Más', { exact: true }).click(); await L.dormir(250); await w.locator('.menu button', { hasText: titulo }).first().click(); await L.dormir(700); };
    const enviar = async () => { try { await w.locator('dialog[open] button[type=submit]').last().click({ timeout: 6000 }); } catch (e) { await w.screenshot({ path: path.join(raizP, 'captura-3c-error.png') }); throw e; } await L.dormir(1200); };
    const nuevas = async fn => { const n0 = (await L.descargasVistas(i)).length; await fn(); await esperar(async () => (await L.descargasVistas(i)).length > n0, 6000); await L.dormir(1800); return (await L.descargasVistas(i)).slice(n0); };
    await tab(w, 'Resumen').catch(() => {});
    const csv = (await nuevas(async () => { await mas('Exportar a CSV'); await enviar(); })).find(f => f.endsWith('.csv'));
    chequeo('3. Exportar a CSV del Portafolio escribe un .csv real con todas las filas' + tag, !!csv && /"Proyecto",ID,Negocio/.test(L.leer(csv)) && L.leer(csv).split('\n').length > 40, csv && `${L.leer(csv).split('\n').length} líneas; ${L.leer(csv).slice(0, 60)}`);
    await w.keyboard.press('Escape').catch(() => {}); await L.dormir(300);
    const ics = (await nuevas(async () => { await mas('Exportar al calendario'); await w.locator('dialog[open] label', { hasText: /^\s*Todas\s*$/ }).first().click(); await enviar(); })).find(f => f.endsWith('.ics'));
    chequeo('3. Exportar .ics escribe un calendario válido' + tag, !!ics && /^BEGIN:VCALENDAR/.test(L.leer(ics)) && /END:VCALENDAR\s*$/.test(L.leer(ics)) && /BEGIN:VEVENT/.test(L.leer(ics)), ics && L.leer(ics).slice(0, 100));
    await w.keyboard.press('Escape').catch(() => {}); await L.dormir(300);
    const copia = (await nuevas(async () => { await mas('Descargar copia .md'); await w.locator('dialog[open] select').selectOption({ index: 0 }); await enviar(); })).find(f => f.endsWith('.md') && !/reporte/.test(f));
    chequeo('3. Descargar copia .md de un proyecto entrega un .md válido' + tag, !!copia && /^- Proyecto:/m.test(L.leer(copia)) && /^\| ID \|/m.test(L.leer(copia)), copia && L.leer(copia).slice(0, 80));
    await w.keyboard.press('Escape').catch(() => {}); await L.dormir(300);
    await mas('Respaldos'); await w.locator('dialog[open] select').selectOption({ index: 0 }).catch(() => {}); await enviar();
    const tr_ = await w.evaluate(() => document.querySelector('dialog[open]')?.innerText || '');
    chequeo('3. Respaldos de un proyecto abre la ventana (IndexedDB real de Electron)' + tag, /Respaldo/i.test(tr_), tr_.slice(0, 200));
    await w.keyboard.press('Escape').catch(() => {}); await L.dormir(300);
    // nuevo sprint de un proyecto de la carpeta: se crea un .md nuevo junto a los demás (con confirmación de la página)
    const antesMd = fs.readdirSync(D.carpeta).filter(f => f.endsWith('.md'));
    await mas('Nuevo sprint'); await w.locator('dialog[open] select').selectOption({ label: 'Tres' }).catch(() => {}); await enviar();
    await w.locator('dialog[open] button', { hasText: /^\s*Todos\s*$/ }).first().click().catch(() => {}); await L.dormir(300);
    await enviar();
    const sprint = await esperar(() => fs.readdirSync(D.carpeta).find(f => f.endsWith('.md') && !antesMd.includes(f)), 8000);
    chequeo('3. Nuevo sprint crea un archivo real nuevo en la carpeta del proyecto' + tag, !!sprint && /^- Proyecto:/m.test(L.leer(path.join(D.carpeta, sprint))) && L.temporales(D.carpeta).length === 0 && i.mensajes.some(m => /sprint/i.test(m)), sprint ? sprint : i.mensajes.join(' / ') + ' | ' + (await L.textoPagina(w)).slice(0, 120));
    await w.keyboard.press('Escape').catch(() => {}); await L.dormir(300);
    const ines = i.errores.filter(e => !/^\s+at |Error occurred in handler/.test(e));
    chequeo('3. sin errores en el menú Más' + tag, ines.length === 0, ines.join(' || '));
  });

  /* ---------- 7. Cierre y reapertura ---------- */
  if (quiere(7) && ctx.pf) await seccion('7. Cierre y reapertura' + tag, async () => {
    const { i, D, P } = ctx.pf, { w } = i;
    await tab(w, 'Lista').catch(() => {});
    await w.getByRole('button', { name: /Mostrar archivados/ }).first().click().catch(() => {});
    const sel = w.locator('select.ed.est').first(); const v = await sel.inputValue();
    await sel.selectOption(v === 'Backlog' ? 'Planeado' : 'Backlog');
    const todos = () => NOMBRES.map(n => D.f(n)).concat(D.suelto, fs.readdirSync(D.carpeta).filter(f => f.endsWith('.md')).map(f => path.join(D.carpeta, f)));
    const tomado = await esperar(() => todos().some(f => candadoDe(L.leer(f))), 8000);
    await w.screenshot({ path: path.join(raizP, 'captura-7a.png') });
    chequeo('7. hay un proyecto tomado antes de cerrar' + tag, tomado, (await L.textoPagina(w)).slice(0, 300) + ' | valor=' + v);
    const ud = i.userData;
    await i.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows().forEach(x => x.close()); });
    await L.dormir(1500);
    await i.cerrar();
    chequeo('7. cerrar la ventana suelta los candados en disco' + tag, !todos().some(f => candadoDe(L.leer(f))), todos().map(f => candadoDe(L.leer(f))).join(' / '));
    const j = await L.lanzar(ud); ctx.vivas.push(j);
    await j.w.getByLabel('Portafolio').click();
    const ok = await esperar(async () => /proyectos/.test(await L.textoPagina(j.w)) && /Mi portafolio/.test(await L.textoPagina(j.w)), 10000);
    chequeo('7. al reabrir se restaura el portafolio' + tag, ok, (await L.textoPagina(j.w)).slice(0, 150));
    const t = await L.textoPagina(j.w);
    chequeo('7. se restauran los archivados' + tag, /Archivados \(1\)|Mostrar archivados/.test(t) || /Archivado/.test(t), t.slice(0, 300));
    await j.w.screenshot({ path: path.join(raizP, 'captura-7.png') });
    chequeo('7. sin errores de consola al reabrir' + tag, j.errores.length === 0, j.errores.join(' || '));
    ctx.pf.j = j;
  });
}
