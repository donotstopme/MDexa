// Puntos 1 (arranque), 2 (archivo suelto), 3 (portafolio), 4 (vigilancia de carpeta), 7 (cierre y reapertura) y 8 (seguridad).
import fs from 'node:fs';
import path from 'node:path';

export const NOMBRES = ['Uno', 'Dos', 'Tres'];
const candadoDe = t => (t.match(/^- En edición:.*$/m) || [''])[0];
const contar = (t, s) => t.split(s).length - 1;

/** Lanza una instancia con su propio perfil y el nombre de usuario ya puesto */
export async function nueva(ctx, nombre, raiz) {
  const ud = path.join(ctx.base, 'perfiles', nombre);   // siempre fuera de `raiz` (que puede ser un volumen que se desmonta)
  const i = await ctx.L.lanzar(ud);
  ctx.vivas.push(i);
  await i.w.evaluate(() => localStorage.setItem('mdexa.usuario', 'Ana Prueba'));
  await i.w.reload(); await i.w.waitForSelector('header');
  return i;
}
export function datos(L, raiz, etiqueta = '') {
  const carpeta = path.join(raiz, `Mis proyectos ñandú${etiqueta}`), suelto = path.join(raiz, `Suelto con espacios${etiqueta}.md`);
  fs.mkdirSync(carpeta, { recursive: true });
  for (const n of NOMBRES) fs.writeFileSync(path.join(carpeta, `${n}.md`), L.proyectoMd(n));
  fs.writeFileSync(suelto, L.proyectoMd('Suelto'));
  return { carpeta, suelto, f: n => path.join(carpeta, `${n}.md`) };
}

export async function seccionesBase(ctx, { raiz = ctx.base, etiqueta = '' } = {}) {
  const { L, quiere } = ctx, { chequeo, seccion, esperar } = L;
  const D = datos(L, raiz, etiqueta);
  const tag = etiqueta ? ` [${etiqueta.trim()}]` : '';

  /* ---------- 1. Arranque ---------- */
  if (quiere(1) && !etiqueta) await seccion('1. Arranque limpio', async () => {
    const i = await nueva(ctx, 'arranque', raiz), { w } = i;
    const v = await w.evaluate(() => ({ api: Object.keys(window.mdexaEscritorio || {}), proc: typeof process, req: typeof require, mod: typeof module, el: typeof window.electron, plat: window.mdexaEscritorio?.plataforma }));
    chequeo('1. window.mdexaEscritorio expuesto', v.api.includes('portafolio') && v.api.includes('escribir') && v.plat === process.platform, JSON.stringify(v));
    chequeo('1. sin process/require/module en la página (contextIsolation + sandbox)', v.proc === 'undefined' && v.req === 'undefined' && v.mod === 'undefined' && v.el === 'undefined', JSON.stringify(v));
    const pkg = JSON.parse(L.leer(path.join(L.raizDesktop, 'package.json')));
    const txt = await L.textoPagina(w);
    chequeo('1. versión visible', txt.includes('v' + pkg.version), txt.slice(0, 80));
    chequeo('1. ventana con título y visible', (await w.title()) === 'MDexa' && await i.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()));
    const cfg = await i.app.evaluate(({ BrowserWindow }) => { const p = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences(); return { ci: p.contextIsolation, ni: p.nodeIntegration, sb: p.sandbox }; });
    chequeo('1. webPreferences seguras', cfg.ci === true && cfg.ni === false && cfg.sb === true, JSON.stringify(cfg));
    // idioma
    const antes = await w.evaluate(() => document.body.innerText);
    await w.getByLabel('Idioma').click(); await L.dormir(300);
    const en = await w.evaluate(() => ({ t: document.body.innerText, l: localStorage.getItem('mdexa.idioma') }));
    chequeo('1. idioma EN: se traduce y se recuerda', en.l === 'en' && en.t !== antes && /No project open|Open a \.md|Open your project/i.test(en.t), en.t.slice(0, 200));
    await w.getByLabel('Language').or(w.getByLabel('Idioma')).first().click(); await L.dormir(300);
    chequeo('1. idioma de vuelta a ES', (await w.evaluate(() => localStorage.getItem('mdexa.idioma'))) === 'es');
    // tema
    const th = async () => w.evaluate(() => ({ a: document.documentElement.dataset.tema ?? null, p: localStorage.getItem('mdexa.tema') }));
    const t0 = await th(); await w.getByLabel('Tema').click(); await L.dormir(200); const t1 = await th(); await w.getByLabel('Tema').click(); await L.dormir(200); const t2 = await th();
    chequeo('1. el tema cambia (auto→claro→oscuro) y se guarda', t0.p !== t1.p && t1.p !== t2.p && t2.p !== null, JSON.stringify([t0, t1, t2]));
    await w.screenshot({ path: path.join(raiz, 'captura-1.png') });
    chequeo('1. sin errores de consola en renderer ni main', i.errores.length === 0, i.errores.join(' || '));
    await i.cerrar();
  });

  /* ---------- 2. Archivo suelto ---------- */
  if (quiere(2)) await seccion('2. Archivo suelto' + tag, async () => {
    const f = D.suelto, i = await nueva(ctx, 'suelto' + etiqueta.replace(/\W/g, ''), raiz), { w } = i;
    await L.encolarAbrir(i, f);
    await w.getByLabel('Abrir .md').click();
    chequeo('2. abre el archivo elegido' + tag, await esperar(async () => (await L.textoPagina(w)).includes('Tomar para editar')), (await L.textoPagina(w)).slice(0, 120));
    await w.evaluate(() => { window.__cambios = 0; window.mdexaEscritorio.alCambiarArchivo(() => { window.__cambios++; }); });
    const orig = L.leer(f);
    await w.getByRole('button', { name: 'Tomar para editar' }).click();
    chequeo('2. el candado queda escrito en el archivo' + tag, await esperar(() => /^- En edición: Ana Prueba \|/m.test(L.leer(f))), candadoDe(L.leer(f)));
    const sel = w.locator('select.ed.est').first();
    const antes = await sel.inputValue();
    await sel.selectOption('En progreso' === antes ? 'Terminado' : 'En progreso');
    const nuevo = await esperar(() => contar(L.leer(f), '| En progreso |') !== contar(orig, '| En progreso |') || contar(L.leer(f), '| Terminado |') !== contar(orig, '| Terminado |'));
    chequeo('2. la edición se guarda en disco' + tag, nuevo);
    chequeo('2. escritura atómica: sin .tmp junto al archivo' + tag, L.temporales(raiz).length === 0, L.temporales(raiz).join(','));
    const bit = L.leer(f);
    chequeo('2. el archivo sigue siendo válido y con bitácora' + tag, /## Bitácora/.test(bit) && /^\| ID \| Negocio/m.test(bit));
    await w.getByRole('button', { name: 'Soltar archivo' }).click();
    chequeo('2. soltar quita el candado' + tag, await esperar(() => !candadoDe(L.leer(f))), candadoDe(L.leer(f)));
    // cambio externo (atómico y no atómico) → el vigilante avisa a la página
    const c0 = await w.evaluate(() => window.__cambios);
    L.escribirExterno(f, L.leer(f) + '\n', false);
    chequeo('2. cambio externo no atómico avisa a la página' + tag, await esperar(async () => (await w.evaluate(() => window.__cambios)) > c0, 6000));
    const c1 = await w.evaluate(() => window.__cambios);
    L.escribirExterno(f, L.leer(f) + '\n', true);
    chequeo('2. cambio externo atómico (renombrar) avisa a la página' + tag, await esperar(async () => (await w.evaluate(() => window.__cambios)) > c1, 6000));
    await w.screenshot({ path: path.join(raiz, 'captura-2.png') });
    await i.cerrar();
    // reabrir: archivo reciente
    const j = await ctx.L.lanzar(i.userData); ctx.vivas.push(j);
    const txt = await esperar(async () => { const t = await L.textoPagina(j.w); return t.includes(path.basename(f)) && t; }, 8000);
    chequeo('2. al reabrir vuelve el último archivo' + tag, !!txt, (await L.textoPagina(j.w)).slice(0, 150));
    chequeo('2. sin errores de consola' + tag, i.errores.length === 0 && j.errores.length === 0, i.errores.concat(j.errores).join(' || '));
    // cerrar la ventana con el archivo tomado suelta el candado
    await j.w.getByRole('button', { name: 'Tomar para editar' }).click();
    await esperar(() => candadoDe(L.leer(f)), 6000);
    await j.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows().forEach(x => x.close()); });
    await L.dormir(1500);
    chequeo('2. cerrar la ventana con el archivo tomado suelta el candado' + tag, !candadoDe(L.leer(f)), candadoDe(L.leer(f)));
    await j.cerrar();
  });
}
