import { app, BrowserWindow, dialog, ipcMain, Menu, shell, type MenuItemConstructorOptions } from 'electron';
import { watch, promises as fs, type FSWatcher } from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';
import { cargarRegistro, escrituraAtomica, fechasModificacion, guardarDato, guardarRegistro, leerDato, leerMarca, leerOrigen, leerRef, escribirRef, pistasDe, pedidoReconexion, nombreCoincide, nombreMdNuevo, rutaNuevaEnCarpeta, crearNuevo, ArchivoExistente, guardarImagenRef, leerImagenRef, borrarImagenRef, guardarImagenAbs, leerImagenAbs, borrarImagenAbs, nombreSeguro, publico, registrar, rutaImagenSegura, rutaDeRef, resolverDentro, rutaRelativaDe, listarDefiniciones, leerDefinicionArchivo, fechaDefinicion, escribirDefinicionArchivo, puedeEscribirCarpeta, type OrigenRegistro } from './archivos';

const esMac = process.platform === 'darwin', esDev = !app.isPackaged && !!process.env.MDEXA_DEV_URL;
const carpetaDatos = () => path.join(app.getPath('userData'), 'datos');
const rutaUltimo = () => path.join(app.getPath('userData'), 'ultimo.json');
const rutaVentana = () => path.join(app.getPath('userData'), 'ventana.json');

// El renderer nunca manda rutas de archivo: sólo se escribe en el archivo que la persona eligió en un diálogo del sistema.
let archivoActual: string | null = null;
let ventana: BrowserWindow | null = null;
let vigilante: FSWatcher | null = null, temporizador: NodeJS.Timeout | null = null;
let saliendo = false;   // true cuando la app se cierra entera (Cmd+Q): tras soltar los candados se continúa la salida

// Portafolio: id opaco -> ruta, sólo en este proceso (la página nunca ve rutas)
const rutaRegistro = () => path.join(app.getPath('userData'), 'portafolio-origenes.json');
let registro: OrigenRegistro[] | null = null;
const origenes = async () => (registro ??= await cargarRegistro(rutaRegistro()));
const nuevoOrigen = async (tipo: 'archivo' | 'carpeta', ruta: string) => { const r = await origenes(), o = registrar(r, tipo, ruta, randomUUID); await guardarRegistro(rutaRegistro(), r).catch(() => {}); return publico(o); };

const filtros = [{ name: 'Markdown', extensions: ['md'] }];
const leer = async (ruta: string) => ({ nombre: path.basename(ruta), texto: await fs.readFile(ruta, 'utf8') });

/**
 * Vigila el archivo abierto y avisa a la página (con un pequeño retraso para juntar varios eventos).
 * Se vigila la CARPETA y se filtra por nombre: así sigue funcionando cuando el archivo se reemplaza con
 * "escribir y renombrar" (lo hace esta app y casi todos los editores); vigilar el archivo solo se pierde en ese caso.
 */
function vigilar(ruta: string) {
  vigilante?.close(); vigilante = null;
  const nombre = path.basename(ruta);
  try {
    vigilante = watch(path.dirname(ruta), (_ev, f) => {
      if (f && f.toString() !== nombre) return;
      if (temporizador) clearTimeout(temporizador);
      temporizador = setTimeout(() => ventana?.webContents.send('archivo:cambio'), 300);
    });
    vigilante.on('error', () => { vigilante?.close(); vigilante = null; });   // unidades de red: queda el refresco periódico de la página
  } catch { /* sin vigilancia: la página vuelve a leer sola cada 15 s */ }
}
async function fijarArchivo(ruta: string) {
  archivoActual = ruta; vigilar(ruta);
  await escrituraAtomica(rutaUltimo(), JSON.stringify({ ruta })).catch(() => {});
}

function registrarIpc() {
  ipcMain.handle('archivo:abrir', async () => {
    const r = await dialog.showOpenDialog(ventana!, { title: 'Abrir archivo de actividades', properties: ['openFile'], filters: filtros });
    if (r.canceled || !r.filePaths[0]) return null;
    await fijarArchivo(r.filePaths[0]); return leer(r.filePaths[0]);
  });
  ipcMain.handle('archivo:ultimo', async () => {
    try {
      const { ruta } = JSON.parse(await fs.readFile(rutaUltimo(), 'utf8')) as { ruta: string };
      const a = await leer(ruta); await fijarArchivo(ruta); return a;
    } catch { return null; }
  });
  ipcMain.handle('archivo:releer', async () => (archivoActual ? leer(archivoActual) : null));
  ipcMain.handle('archivo:escribir', async (_e, texto: unknown) => {
    if (!archivoActual || typeof texto !== 'string') throw new Error('No hay archivo abierto');
    await escrituraAtomica(archivoActual, texto);
  });
  ipcMain.handle('archivo:crear', async (_e, sugerido: unknown, texto: unknown) => {
    if (typeof sugerido !== 'string' || typeof texto !== 'string') throw new Error('Datos no válidos');
    const base = archivoActual ? path.dirname(archivoActual) : app.getPath('documents');
    const r = await dialog.showSaveDialog(ventana!, { title: 'Guardar archivo nuevo', defaultPath: path.join(base, nombreSeguro(sugerido)), filters: filtros });
    if (r.canceled || !r.filePath) return null;
    const ruta = /\.md$/i.test(r.filePath) ? r.filePath : r.filePath + '.md';
    await escrituraAtomica(ruta, texto); await fijarArchivo(ruta); return path.basename(ruta);
  });
  ipcMain.handle('imagen:guardar', async (_e, ruta: unknown, datos: unknown) => {
    const abs = archivoActual && typeof ruta === 'string' ? rutaImagenSegura(archivoActual, ruta) : null;
    if (!abs) throw new Error('Ruta de imagen no válida');
    await guardarImagenAbs(abs, datos);
  });
  ipcMain.handle('imagen:leer', async (_e, ruta: unknown) => {
    const abs = archivoActual && typeof ruta === 'string' ? rutaImagenSegura(archivoActual, ruta) : null;
    return abs ? leerImagenAbs(abs) : null;
  });
  ipcMain.handle('imagen:borrar', async (_e, ruta: unknown) => {
    const abs = archivoActual && typeof ruta === 'string' ? rutaImagenSegura(archivoActual, ruta) : null;
    if (abs) await borrarImagenAbs(abs);
  });
  ipcMain.handle('portafolio:archivos', async () => {
    const r = await dialog.showOpenDialog(ventana!, { title: 'Agregar archivos al portafolio', properties: ['openFile', 'multiSelections'], filters: filtros });
    if (r.canceled || !r.filePaths.length) return null;
    const out = []; for (const f of r.filePaths) out.push(await nuevoOrigen('archivo', f));
    return out;
  });
  ipcMain.handle('portafolio:carpeta', async () => {
    const r = await dialog.showOpenDialog(ventana!, { title: 'Agregar carpeta al portafolio', properties: ['openDirectory'] });
    return r.canceled || !r.filePaths[0] ? null : nuevoOrigen('carpeta', r.filePaths[0]);
  });
  ipcMain.handle('portafolio:quitar', async (_e, id: unknown) => {
    const r = await origenes(), i = r.findIndex(o => o.id === id);
    if (i >= 0) { r.splice(i, 1); await guardarRegistro(rutaRegistro(), r).catch(() => {}); }
  });
  ipcMain.handle('portafolio:leer', async (_e, id: unknown) => leerOrigen((await origenes()).find(o => o.id === id)));
  ipcMain.handle('portafolio:modificados', async (_e, refs: unknown) => fechasModificacion(await origenes(), refs));
  ipcMain.handle('portafolio:abrir', async (_e, ref: unknown) => {
    const ruta = rutaDeRef(await origenes(), ref);
    if (!ruta) return null;
    try { const a = await leer(ruta); await fijarArchivo(ruta); return a; } catch { return null; }
  });
  ipcMain.handle('portafolio:releer', async (_e, ref: unknown) => leerRef(await origenes(), ref));
  ipcMain.handle('portafolio:escribir', async (_e, ref: unknown, texto: unknown) => escribirRef(await origenes(), ref, texto));
  ipcMain.handle('portafolio:pistas', async (_e, ids: unknown) => pistasDe(await origenes(), ids));
  // Importar un portafolio: la "pista" sólo posiciona el diálogo del sistema; el acceso lo da lo que la persona elige, y debe llamarse igual
  ipcMain.handle('portafolio:reconectar', async (_e, o: unknown) => {
    const q = pedidoReconexion(o);
    if (!q) throw new Error('Datos no válidos');
    const r = await dialog.showOpenDialog(ventana!, q.tipo === 'carpeta'
      ? { title: `Elegir la carpeta «${q.nombre}»`, defaultPath: q.pista ?? undefined, properties: ['openDirectory'] }
      : { title: `Elegir el archivo «${q.nombre}»`, defaultPath: q.pista ?? undefined, properties: ['openFile'], filters: filtros });
    if (r.canceled || !r.filePaths[0]) return null;
    const ruta = r.filePaths[0];
    if (!nombreCoincide(q.nombre, ruta)) return { elegido: path.basename(ruta) };
    return { origen: await nuevoOrigen(q.tipo, ruta) };
  });
  // Proyecto nuevo: un .md que NO existía (flag wx); en la carpeta de un origen registrado o donde la persona elija
  ipcMain.handle('portafolio:crear', async (_e, sugerido: unknown, texto: unknown, carpeta: unknown) => {
    if (typeof texto !== 'string' || !nombreMdNuevo(sugerido)) throw new Error('Datos no válidos');
    let ruta: string | null;
    if (carpeta === null || carpeta === undefined) {
      const r = await dialog.showSaveDialog(ventana!, { title: 'Crear el archivo del proyecto', defaultPath: path.join(app.getPath('documents'), nombreMdNuevo(sugerido)!), filters: filtros });
      if (r.canceled || !r.filePath) return null;
      ruta = /\.md$/i.test(r.filePath) ? r.filePath : r.filePath + '.md';
    } else {
      ruta = rutaNuevaEnCarpeta(await origenes(), carpeta, sugerido);
      if (!ruta) throw new Error('La carpeta no es válida');
    }
    try { await crearNuevo(ruta, texto); }
    catch (e) { if (e instanceof ArchivoExistente) return { existe: true, nombre: e.nombre }; throw e; }
    return carpeta === null || carpeta === undefined ? { origen: await nuevoOrigen('archivo', ruta), nombre: path.basename(ruta) } : { nombre: path.basename(ruta) };
  });
  // Portafolio compartido: `dir` es el id de una CARPETA que la persona eligió; cada ruta relativa se valida y se resuelve dentro de ella
  const carpetaCompartida = async (dir: unknown) => (await origenes()).find(o => o.id === dir && o.tipo === 'carpeta')?.ruta ?? null;
  ipcMain.handle('compartido:elegir', async () => {
    const r = await dialog.showOpenDialog(ventana!, { title: 'Elegir la carpeta compartida de los proyectos', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const o = await nuevoOrigen('carpeta', r.filePaths[0]);
    return { dir: o.id, nombre: o.nombre, definiciones: await listarDefiniciones(r.filePaths[0]) };
  });
  ipcMain.handle('compartido:definiciones', async (_e, dir: unknown) => { const c = await carpetaCompartida(dir); return c ? listarDefiniciones(c) : []; });
  ipcMain.handle('compartido:leer', async (_e, dir: unknown, archivo: unknown) => { const c = await carpetaCompartida(dir); return c ? leerDefinicionArchivo(c, archivo) : { estado: 'falta' }; });
  ipcMain.handle('compartido:sondear', async (_e, dir: unknown, archivo: unknown) => { const c = await carpetaCompartida(dir); return c ? fechaDefinicion(c, archivo) : null; });
  ipcMain.handle('compartido:resolver', async (_e, dir: unknown, tipo: unknown, ruta: unknown) => {
    const c = await carpetaCompartida(dir);
    if (!c || (tipo !== 'archivo' && tipo !== 'carpeta')) return null;
    const abs = await resolverDentro(c, tipo, ruta);
    return abs ? nuevoOrigen(tipo, abs) : null;
  });
  ipcMain.handle('compartido:ruta-relativa', async (_e, dir: unknown, origen: unknown) => {
    const c = await carpetaCompartida(dir), o = (await origenes()).find(x => x.id === origen);
    return c && o ? rutaRelativaDe(c, o.ruta) : null;
  });
  ipcMain.handle('compartido:escribir', async (_e, dir: unknown, archivo: unknown, texto: unknown, esperado: unknown) => {
    const c = await carpetaCompartida(dir);
    return c ? escribirDefinicionArchivo(c, archivo, texto, esperado) : { ok: false, motivo: 'error', aviso: 'Carpeta desconocida' };
  });
  ipcMain.handle('compartido:puede-escribir', async (_e, dir: unknown) => { const c = await carpetaCompartida(dir); return c ? puedeEscribirCarpeta(c) : false; });
  ipcMain.handle('portafolio:imagen-guardar', async (_e, ref: unknown, ruta: unknown, datos: unknown) => guardarImagenRef(await origenes(), ref, ruta, datos));
  ipcMain.handle('portafolio:imagen-leer', async (_e, ref: unknown, ruta: unknown) => leerImagenRef(await origenes(), ref, ruta));
  ipcMain.handle('portafolio:imagen-borrar', async (_e, ref: unknown, ruta: unknown) => borrarImagenRef(await origenes(), ref, ruta));
  ipcMain.handle('marca:leer', () => leerMarca(archivoActual));
  ipcMain.handle('dato:leer', (_e, clave: unknown) => (typeof clave === 'string' ? leerDato(carpetaDatos(), clave) : undefined));
  ipcMain.handle('dato:guardar', (_e, clave: unknown, valor: unknown) => { if (typeof clave === 'string') return guardarDato(carpetaDatos(), clave, valor); });
}

function menu() {
  const t: MenuItemConstructorOptions[] = [
    ...(esMac ? [{ role: 'appMenu' as const }] : []),
    { label: 'Archivo', submenu: [esMac ? { role: 'close' as const } : { role: 'quit' as const }] },
    // Sin "Deshacer/Rehacer" en el menú: la página usa Ctrl/Cmd+Z para deshacer los cambios de las actividades
    { label: 'Edición', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Ver', submenu: [{ role: 'togglefullscreen' }, { type: 'separator' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, ...(esDev ? [{ type: 'separator' as const }, { role: 'toggleDevTools' as const }] : [])] },
    { label: 'Ventana', submenu: [{ role: 'minimize' }, ...(esMac ? [{ role: 'front' as const }] : [])] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

async function crearVentana() {
  let b = { width: 1400, height: 900 } as { width: number; height: number; x?: number; y?: number };
  try { b = { ...b, ...JSON.parse(await fs.readFile(rutaVentana(), 'utf8')) }; } catch { /* primera vez */ }
  ventana = new BrowserWindow({
    ...b, minWidth: 900, minHeight: 600, show: false, title: 'MDexa', backgroundColor: '#12151a',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  const w = ventana;
  w.once('ready-to-show', () => w.show());
  w.on('close', () => { if (!w.isMinimized() && !w.isFullScreen()) void fs.writeFile(rutaVentana(), JSON.stringify(w.getBounds())).catch(() => {}); });
  // Antes de cerrar, la página suelta los candados que tenga (archivo y Portafolio); se espera a que avise (con tope) para no dejarlos tomados 5 min
  let soltando = false, listo = false;
  const terminar = () => { if (listo) return; listo = true; if (!w.isDestroyed()) w.close(); if (saliendo) app.quit(); };
  w.on('close', e => {
    if (listo || w.webContents.isCrashed() || w.webContents.isLoading()) return;
    e.preventDefault();
    if (soltando) return;
    soltando = true;
    ipcMain.once('ventana:lista', terminar);
    w.webContents.send('ventana:cerrar');
    setTimeout(terminar, 4000);
  });
  w.on('closed', () => { ventana = null; vigilante?.close(); });

  // Enlaces: los de internet y el correo se abren fuera; sólo se permiten ventanas en blanco (el reporte que se imprime)
  const externo = (u: string) => /^(https?|mailto):/i.test(u);
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url === '') return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } } };
    if (externo(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:') && !(esDev && url.startsWith(process.env.MDEXA_DEV_URL!))) { e.preventDefault(); if (externo(url)) void shell.openExternal(url); } });

  if (esDev) await w.loadURL(process.env.MDEXA_DEV_URL!);
  else await w.loadFile(app.isPackaged ? path.join(process.resourcesPath, 'app', 'index.html') : path.join(__dirname, '..', '..', 'app', 'dist', 'index.html'));
}

app.on('before-quit', () => { saliendo = true; });
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
  app.whenReady().then(async () => {
    app.setName('MDexa');
    registrarIpc(); menu(); await crearVentana();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) void crearVentana(); });
  });
  app.on('window-all-closed', () => { if (!esMac) app.quit(); });
}
