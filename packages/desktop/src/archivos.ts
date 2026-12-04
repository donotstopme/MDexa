import { createHash } from 'node:crypto';
import { constants as fsConstants, promises as fs } from 'node:fs';
import * as path from 'node:path';

/**
 * Lógica de archivos de la versión de escritorio. Es independiente de Electron para poder probarla
 * (y para que funcione igual en Windows, macOS y Linux: sólo usa `path` y `fs`).
 */

/** Escribe el archivo de forma atómica (archivo temporal + renombrar), para que nadie lea un archivo a medias. */
export async function escrituraAtomica(rutaIn: string, texto: string): Promise<void> {
  // Si es un enlace simbólico se escribe en su destino: renombrar encima reemplazaría el enlace por un archivo
  const ruta = await fs.realpath(rutaIn).catch(() => rutaIn);
  const tmp = `${ruta}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tmp, texto, 'utf8');
    await fs.rename(tmp, ruta);
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    // Algunas unidades de red o antivirus (sobre todo en Windows) impiden renombrar: se escribe directo
    if ((e as NodeJS.ErrnoException).code === 'EPERM' || (e as NodeJS.ErrnoException).code === 'EBUSY' || (e as NodeJS.ErrnoException).code === 'EXDEV') await fs.writeFile(ruta, texto, 'utf8');
    else throw e;
  }
}

/** Una imagen sólo puede vivir en `<carpeta>-imagenes/<archivo>` junto al .md. Devuelve la ruta absoluta o null si no es válida. */
export function rutaImagenSegura(archivoMd: string, ruta: string): string | null {
  const partes = ruta.split('/');
  if (partes.length !== 2 || partes.some(p => !p || p === '.' || p === '..' || /[\\:*?"<>|\0]/.test(p))) return null;
  if (!/-imagenes$/.test(partes[0])) return null;
  const base = path.dirname(archivoMd), abs = path.join(base, partes[0], partes[1]);
  return path.relative(base, abs).startsWith('..') ? null : abs;
}

/**
 * Personalización de la carpeta del .md: mdexa-config.js (sólo se lee como texto, nunca se ejecuta) y logo.png.
 * Nombres fijos y con límite de tamaño.
 */
export async function leerMarca(archivoMd: string | null): Promise<{ config: string | null; logo: string | null }> {
  const leer = async (nombre: string, max: number) => {
    if (!archivoMd) return null;
    try {
      const ruta = path.join(path.dirname(archivoMd), nombre), s = await fs.stat(ruta);
      return s.isFile() && s.size <= max ? await fs.readFile(ruta) : null;
    } catch { return null; }
  };
  const [config, logo] = await Promise.all([leer('mdexa-config.js', 20_000), leer('logo.png', 2_000_000)]);
  return { config: config?.toString('utf8') ?? null, logo: logo ? `data:image/png;base64,${logo.toString('base64')}` : null };
}

/** Nombre de archivo propio y sin caracteres que algún sistema no admite */
export const nombreSeguro = (n: string): string => (n.replace(/[\\/:*?"<>|\0]/g, '-').trim() || 'actividades.md');

/** Datos locales: un archivo JSON por clave dentro de `dir` (la clave puede traer cualquier carácter: se usa su huella) */
const archivoDato = (dir: string, clave: string) => path.join(dir, createHash('sha1').update(clave).digest('hex') + '.json');
export async function leerDato(dir: string, clave: string): Promise<unknown> {
  try { const o = JSON.parse(await fs.readFile(archivoDato(dir, clave), 'utf8')); return o.clave === clave ? o.valor : undefined; } catch { return undefined; }
}
export async function guardarDato(dir: string, clave: string, valor: unknown): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
  await escrituraAtomica(archivoDato(dir, clave), JSON.stringify({ clave, valor }));
}

/* ---------------- Portafolio (sólo lectura) ----------------
 * El registro id -> ruta vive en el proceso principal. La página sólo conoce ids opacos y nombres. */

export interface OrigenRegistro { id: string; tipo: 'archivo' | 'carpeta'; ruta: string }
export interface OrigenPublico { id: string; tipo: 'archivo' | 'carpeta'; nombre: string }
export interface ProyectoLeido { ref: string; origen: string; nombre: string; texto: string; modificado: number }
export type EstadoOrigen = 'ok' | 'permiso' | 'falta';
export type Validador = (texto: string) => boolean;

/** Un origen sin ruta, listo para enviarse a la página */
export const publico = (o: OrigenRegistro): OrigenPublico => ({ id: o.id, tipo: o.tipo, nombre: path.basename(o.ruta) });

/**
 * Filtro previo, equivalente a `esArchivoMDexa` del core (este proceso no importa el core en tiempo de ejecución; la app
 * vuelve a validar): la clave `Proyecto` o de versión en el encabezado y una tabla con columna Actividad.
 */
const sinAcentos = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const pareceArchivoMDexa: Validador = texto => {
  let clave = false, tabla = false;
  for (const linea of texto.split(/\r?\n/)) {
    const l = linea.trim();
    if (l.startsWith('|')) {
      if (l.replace(/^\|/, '').replace(/\|$/, '').split('|').map(sinAcentos).includes('actividad')) tabla = true;
    } else {
      const m = l.match(/^[-*]\s*([^:]+?)\s*:/);
      if (m && ['proyecto', 'version de mdexa', 'version del gestor'].includes(sinAcentos(m[1]!))) clave = true;
    }
    if (clave && tabla) return true;
  }
  return false;
};

const codigo = (e: unknown) => (e as NodeJS.ErrnoException)?.code;
const estadoDeError = (e: unknown): EstadoOrigen => (codigo(e) === 'EACCES' || codigo(e) === 'EPERM' ? 'permiso' : 'falta');

/** Nombres de los .md de una carpeta (sin recursión, sólo archivos regulares), ordenados */
export async function listarMd(dir: string): Promise<string[]> {
  const es = await fs.readdir(dir, { withFileTypes: true });
  return es.filter(e => (e.isFile() || e.isSymbolicLink()) && /\.md$/i.test(e.name)).map(e => e.name).sort((a, b) => a.localeCompare(b));
}

/** Lee un archivo con su fecha de modificación */
export async function leerConFecha(ruta: string): Promise<{ texto: string; modificado: number }> {
  const s = await fs.stat(ruta);
  if (!s.isFile()) throw Object.assign(new Error('No es un archivo'), { code: 'ENOENT' });
  return { texto: await fs.readFile(ruta, 'utf8'), modificado: Math.floor(s.mtimeMs) };
}

/** Ref estable: el id del origen (archivo) o `id/nombre` (archivo dentro de una carpeta) */
export const refDe = (o: { id: string; tipo: string }, nombre: string) => (o.tipo === 'archivo' ? o.id : `${o.id}/${nombre}`);

/** Lee un origen. Nunca lanza: devuelve el estado. En carpeta, un archivo ilegible se omite sin tumbar el resto. */
export async function leerOrigen(o: OrigenRegistro | undefined, valida: Validador = pareceArchivoMDexa): Promise<{ estado: EstadoOrigen; proyectos: ProyectoLeido[] }> {
  if (!o) return { estado: 'falta', proyectos: [] };
  try {
    if (o.tipo === 'archivo') {
      const l = await leerConFecha(o.ruta);
      return { estado: 'ok', proyectos: [{ ref: refDe(o, ''), origen: o.id, nombre: path.basename(o.ruta), ...l }] };
    }
    const proyectos: ProyectoLeido[] = [];
    for (const n of await listarMd(o.ruta)) {
      try {
        const l = await leerConFecha(path.join(o.ruta, n));
        if (valida(l.texto)) proyectos.push({ ref: refDe(o, n), origen: o.id, nombre: n, ...l });
      } catch { /* este archivo no se pudo leer: se omite */ }
    }
    return { estado: 'ok', proyectos };
  } catch (e) { return { estado: estadoDeError(e), proyectos: [] }; }
}

/** Ruta de un ref, sólo si su origen está registrado y el nombre es un .md simple dentro de la carpeta */
export function rutaDeRef(registro: OrigenRegistro[], ref: unknown): string | null {
  if (typeof ref !== 'string') return null;
  const i = ref.indexOf('/'), id = i < 0 ? ref : ref.slice(0, i), o = registro.find(x => x.id === id);
  if (!o) return null;
  if (o.tipo === 'archivo') return i < 0 ? o.ruta : null;
  const n = ref.slice(i + 1);
  if (i < 0 || !n || n === '.' || n === '..' || /[\\/\0]/.test(n) || !/\.md$/i.test(n)) return null;
  return path.join(o.ruta, n);
}

/** Lee UN proyecto por ref. Nunca lanza: null si el ref no es válido/desconocido o el archivo falta o no se puede leer. */
export async function leerRef(registro: OrigenRegistro[], ref: unknown): Promise<ProyectoLeido | null> {
  const ruta = rutaDeRef(registro, ref);
  if (!ruta || typeof ref !== 'string') return null;
  try {
    const l = await leerConFecha(ruta);
    return { ref, origen: ref.split('/')[0], nombre: path.basename(ruta), ...l };
  } catch { return null; }
}

/**
 * Reemplaza el contenido de UN proyecto por ref (escritura atómica). Sólo archivos que YA existen: nunca crea archivos
 * ni escribe fuera del registro. Lanza un Error con mensaje claro si el ref no es válido, el archivo falta o no hay permiso.
 */
export async function escribirRef(registro: OrigenRegistro[], ref: unknown, texto: unknown): Promise<void> {
  if (typeof texto !== 'string') throw new Error('Contenido no válido');
  const ruta = rutaDeRef(registro, ref);
  if (!ruta) throw new Error('Proyecto no válido o desconocido');
  try {
    const s = await fs.stat(ruta);
    if (!s.isFile()) throw Object.assign(new Error('No es un archivo'), { code: 'ENOENT' });
    await escrituraAtomica(ruta, texto);
  } catch (e) {
    const c = codigo(e);
    throw new Error(c === 'ENOENT' ? 'El archivo del proyecto ya no existe' : c === 'EACCES' || c === 'EPERM' || c === 'EROFS' ? 'Sin permiso para escribir el archivo del proyecto' : `No se pudo escribir el archivo del proyecto${(e as Error)?.message ? `: ${(e as Error).message}` : ''}`);
  }
}

/** Fechas de modificación (ms) sin leer el contenido; lo que no existe o no es un ref válido se omite */
export async function fechasModificacion(registro: OrigenRegistro[], refs: unknown): Promise<Record<string, number>> {
  const r: Record<string, number> = {};
  if (!Array.isArray(refs)) return r;
  await Promise.all(refs.slice(0, 5000).map(async ref => {
    const ruta = rutaDeRef(registro, ref);
    if (!ruta) return;
    try { const s = await fs.stat(ruta); if (s.isFile()) r[ref as string] = Math.floor(s.mtimeMs); } catch { /* sin dato */ }
  }));
  return r;
}

/* ---- Imágenes de un proyecto del Portafolio ----
 * Igual que en el archivo abierto: sólo `<carpeta>-imagenes/<archivo>` junto al .md del proyecto. La página manda el ref
 * (id opaco) y la ruta relativa, nunca rutas absolutas; aquí se resuelve y se valida todo. */
export const MAX_IMAGEN = 20 * 1024 * 1024;

/** Ruta absoluta de una imagen de un proyecto, o null si el ref o la ruta no son válidos (nada fuera de la carpeta de imágenes) */
export function rutaImagenDeRef(registro: OrigenRegistro[], ref: unknown, ruta: unknown): string | null {
  const md = rutaDeRef(registro, ref);
  return md && typeof ruta === 'string' ? rutaImagenSegura(md, ruta) : null;
}

/** La carpeta de imágenes no puede ser un enlace simbólico (llevaría a escribir fuera de ella) */
async function carpetaSinEnlace(abs: string): Promise<void> {
  const dir = path.dirname(abs);
  try { if ((await fs.lstat(dir)).isSymbolicLink()) throw new Error('La carpeta de imágenes no puede ser un enlace'); }
  catch (e) { if (codigo(e) !== 'ENOENT') throw e; }
}
/** Ni la imagen: un enlace simbólico a un archivo ajeno haría que escribir (o leer) tocara algo fuera de la carpeta de imágenes */
async function imagenSinEnlace(abs: string): Promise<void> {
  try { if ((await fs.lstat(abs)).isSymbolicLink()) throw new Error('La imagen no puede ser un enlace'); }
  catch (e) { if (codigo(e) !== 'ENOENT') throw e; }
}

/** Operaciones sobre una imagen ya resuelta con `rutaImagenSegura` (las usan el archivo abierto y los proyectos del Portafolio) */
export async function guardarImagenAbs(abs: string, datos: unknown): Promise<void> {
  if (!(datos instanceof ArrayBuffer || ArrayBuffer.isView(datos))) throw new Error('Datos de imagen no válidos');
  const buf = ArrayBuffer.isView(datos) ? Buffer.from(datos.buffer, datos.byteOffset, datos.byteLength) : Buffer.from(datos);
  if (buf.length > MAX_IMAGEN) throw new Error('La imagen es demasiado grande');
  await carpetaSinEnlace(abs);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await carpetaSinEnlace(abs);
  await imagenSinEnlace(abs);
  await fs.writeFile(abs, buf);
}
export async function leerImagenAbs(abs: string): Promise<ArrayBuffer | null> {
  try {
    await carpetaSinEnlace(abs); await imagenSinEnlace(abs);
    const b = await fs.readFile(abs);
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  } catch { return null; }
}
export async function borrarImagenAbs(abs: string): Promise<void> {
  await carpetaSinEnlace(abs);
  await fs.rm(abs, { force: true });   // si fuera un enlace se quita el enlace, nunca su destino
}

export const guardarImagenRef = async (registro: OrigenRegistro[], ref: unknown, ruta: unknown, datos: unknown): Promise<void> => {
  const abs = rutaImagenDeRef(registro, ref, ruta);
  if (!abs) throw new Error('Ruta de imagen no válida');
  await guardarImagenAbs(abs, datos);
};
export const leerImagenRef = async (registro: OrigenRegistro[], ref: unknown, ruta: unknown): Promise<ArrayBuffer | null> => {
  const abs = rutaImagenDeRef(registro, ref, ruta);
  return abs ? leerImagenAbs(abs) : null;
};
export const borrarImagenRef = async (registro: OrigenRegistro[], ref: unknown, ruta: unknown): Promise<void> => {
  const abs = rutaImagenDeRef(registro, ref, ruta);
  if (!abs) throw new Error('Ruta de imagen no válida');
  await borrarImagenAbs(abs);
};

/* ---- Compartir y crear (Portafolio) ---- */

/** Rutas completas de orígenes registrados (id -> ruta); lo desconocido se omite. Sólo se usan al exportar por decisión de la persona. */
export function pistasDe(registro: OrigenRegistro[], ids: unknown): Record<string, string> {
  const r: Record<string, string> = {};
  if (!Array.isArray(ids)) return r;
  for (const id of ids.slice(0, 500)) { const o = typeof id === 'string' ? registro.find(x => x.id === id) : undefined; if (o) r[o.id] = o.ruta; }
  return r;
}

/** La pista de un archivo exportado es SÓLO un lugar donde abrir el diálogo: ruta absoluta, sin NUL ni saltos y de tamaño razonable */
export function pistaValida(p: unknown): string | null {
  return typeof p === 'string' && p.length > 0 && p.length <= 1024 && !/[\0\r\n]/.test(p) && path.isAbsolute(p) ? path.normalize(p) : null;
}

/** ¿Lo elegido en el diálogo es lo que pedía el archivo de portafolio? (mismo nombre; sin distinguir mayúsculas) */
export const nombreCoincide = (esperado: unknown, ruta: string): boolean => typeof esperado === 'string' && !!esperado && path.basename(ruta).toLowerCase() === esperado.toLowerCase();

/** Datos de un origen pedido por la página: tipo y nombre simples (el nombre es sólo para comparar) */
export function pedidoReconexion(o: unknown): { tipo: 'archivo' | 'carpeta'; nombre: string; pista: string | null } | null {
  if (!o || typeof o !== 'object') return null;
  const { tipo, nombre, pista } = o as Record<string, unknown>;
  if ((tipo !== 'archivo' && tipo !== 'carpeta') || typeof nombre !== 'string' || !nombre || nombre.length > 255 || /[\\/\0]/.test(nombre)) return null;
  return { tipo, nombre, pista: pistaValida(pista) };
}

/** Nombre de un .md nuevo: un solo componente, sin caracteres que algún sistema no admite, siempre con extensión .md */
export function nombreMdNuevo(n: unknown): string | null {
  if (typeof n !== 'string') return null;
  let s = n.replace(/[\\/:*?"<>|\0\r\n]/g, '-').trim().replace(/^\.+/, '').slice(0, 120).trim();
  if (!s) return null;
  if (!/\.md$/i.test(s)) s += '.md';
  if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(s)) s = '_' + s;   // nombres reservados de Windows
  return s.length > 3 ? s : null;
}

export class ArchivoExistente extends Error { constructor(public nombre: string) { super(`Ya existe un archivo llamado «${nombre}»`); } }

/** Crea un archivo NUEVO en `ruta` (la carpeta ya validada o la elegida en el diálogo): falla con ArchivoExistente si ya hay algo con ese nombre */
export async function crearNuevo(ruta: string, texto: unknown): Promise<void> {
  if (typeof texto !== 'string') throw new Error('Contenido no válido');
  try { await fs.writeFile(ruta, texto, { encoding: 'utf8', flag: 'wx' }); }   // wx: falla si existe (nunca pisa)
  catch (e) { if (codigo(e) === 'EEXIST') throw new ArchivoExistente(path.basename(ruta)); throw e; }
}

/** Ruta del archivo nuevo dentro de la carpeta de un origen registrado; null si el origen no es una carpeta registrada o el nombre no es válido */
export function rutaNuevaEnCarpeta(registro: OrigenRegistro[], carpeta: unknown, nombre: unknown): string | null {
  const o = typeof carpeta === 'string' ? registro.find(x => x.id === carpeta && x.tipo === 'carpeta') : undefined, n = nombreMdNuevo(nombre);
  return o && n ? path.join(o.ruta, n) : null;
}

/** Registro persistente de orígenes (JSON en la carpeta de datos del programa) */
export async function cargarRegistro(archivo: string): Promise<OrigenRegistro[]> {
  try {
    const l = JSON.parse(await fs.readFile(archivo, 'utf8'));
    return Array.isArray(l) ? l.filter(o => o && typeof o.id === 'string' && typeof o.ruta === 'string' && (o.tipo === 'archivo' || o.tipo === 'carpeta')) : [];
  } catch { return []; }
}
export const guardarRegistro = (archivo: string, r: OrigenRegistro[]) => escrituraAtomica(archivo, JSON.stringify(r));

/** Agrega una ruta elegida en el diálogo (si ya estaba, devuelve la existente) */
export function registrar(registro: OrigenRegistro[], tipo: 'archivo' | 'carpeta', ruta: string, nuevoId: () => string): OrigenRegistro {
  const ya = registro.find(o => o.tipo === tipo && o.ruta === ruta);
  if (ya) return ya;
  const o = { id: nuevoId(), tipo, ruta }; registro.push(o); return o;
}

/* ---------- Portafolio compartido: la definición viva `<nombre>.mdexa-portafolio.json` en la carpeta compartida ---------- */

export const SUFIJO_DEFINICION = '.mdexa-portafolio.json';
export const MAX_DEFINICION = 1024 * 1024;
const MAX_RUTA = 1024, MAX_PROFUNDIDAD = 12;
export const huellaDe = (texto: string) => createHash('sha256').update(texto, 'utf8').digest('hex');

/** Nombre simple de un archivo de definición (sin carpetas, termina en el sufijo) */
export const nombreDefinicionValido = (n: unknown): n is string => typeof n === 'string' && n.length > SUFIJO_DEFINICION.length && n.length <= 255 && n.toLowerCase().endsWith(SUFIJO_DEFINICION) && !/[\\/:*?"<>|\0]/.test(n) && n !== '.' && n !== '..' && !n.startsWith('.');

/** Segmentos de una ruta RELATIVA válida (con `/`); `.` sola significa la propia carpeta. Rechaza absolutas, `..`, `\`, `:`, vacíos y control. null si no es válida. */
export function segmentosRelativos(ruta: unknown): string[] | null {
  if (typeof ruta !== 'string' || !ruta || ruta.length > MAX_RUTA) return null;
  if (ruta === '.') return [];
  if (/[\\:*?"<>|\0\x01-\x1f]/.test(ruta) || ruta.startsWith('/')) return null;
  const s = ruta.split('/');
  if (s.length > MAX_PROFUNDIDAD || s.some(x => !x || x === '.' || x === '..' || x !== x.trim())) return null;
  return s;
}

const dentroDe = (base: string, destino: string) => { const r = path.relative(base, destino); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

/**
 * Resuelve una ruta relativa dentro de la carpeta compartida. Devuelve la ruta (la de la carpeta elegida más los segmentos) sólo si:
 * la ruta relativa es válida, el destino existe y es del tipo pedido (un archivo debe ser .md), y su ruta REAL (sin enlaces simbólicos)
 * sigue dentro de la carpeta compartida. Un enlace que escapa de la carpeta se rechaza. null en cualquier otro caso.
 */
export async function resolverDentro(base: string, tipo: 'archivo' | 'carpeta', rel: unknown): Promise<string | null> {
  const seg = segmentosRelativos(rel); if (!seg) return null;
  try {
    const realBase = await fs.realpath(base);
    const destino = path.join(base, ...seg);
    const real = await fs.realpath(destino);
    if (!dentroDe(realBase, real)) return null;
    const s = await fs.stat(real);
    if (tipo === 'archivo' ? !s.isFile() || !/\.md$/i.test(destino) : !s.isDirectory()) return null;
    return destino;
  } catch { return null; }
}

/** Ruta relativa (con `/`) de un origen respecto de la carpeta compartida, comparando rutas reales; null si queda fuera; `.` si es la propia carpeta */
export async function rutaRelativaDe(base: string, ruta: string): Promise<string | null> {
  try {
    const r = path.relative(await fs.realpath(base), await fs.realpath(ruta));
    if (r === '') return '.';
    if (r.startsWith('..') || path.isAbsolute(r)) return null;
    const seg = r.split(path.sep);
    return segmentosRelativos(seg.join('/')) ? seg.join('/') : null;
  } catch { return null; }
}

export async function listarDefiniciones(dir: string): Promise<string[]> {
  try {
    const es = await fs.readdir(dir, { withFileTypes: true });
    return es.filter(e => e.isFile() && nombreDefinicionValido(e.name)).map(e => e.name).sort((a, b) => a.localeCompare(b));
  } catch { return []; }
}

export type LecturaDefinicion = { estado: 'ok'; texto: string; hash: string; modificado: number; tamano: number } | { estado: 'permiso' | 'falta' };
export async function leerDefinicionArchivo(dir: string, nombre: unknown): Promise<LecturaDefinicion> {
  if (!nombreDefinicionValido(nombre)) return { estado: 'falta' };
  try {
    const ruta = path.join(dir, nombre), s = await fs.stat(ruta);
    if (!s.isFile()) return { estado: 'falta' };
    if (s.size > MAX_DEFINICION) return { estado: 'ok', texto: '', hash: 'grande', modificado: Math.floor(s.mtimeMs), tamano: s.size };   // el validador del core la rechazará por tamaño
    const texto = await fs.readFile(ruta, 'utf8');
    return { estado: 'ok', texto, hash: huellaDe(texto), modificado: Math.floor(s.mtimeMs), tamano: s.size };
  } catch (e) { return { estado: estadoDeError(e) as 'permiso' | 'falta' }; }
}
export async function fechaDefinicion(dir: string, nombre: unknown): Promise<number | null> {
  if (!nombreDefinicionValido(nombre)) return null;
  try { const s = await fs.stat(path.join(dir, nombre)); return s.isFile() ? Math.floor(s.mtimeMs) : null; } catch { return null; }
}

export type EscrituraDefinicion = { ok: true; hash: string; modificado: number } | { ok: false; motivo: 'cambio' | 'existe' | 'permiso' | 'error'; aviso?: string };
/**
 * Escribe la definición de forma atómica y condicionada. `esperado` null: sólo crea (un archivo temporal se enlaza con `link`, que nunca pisa;
 * si el sistema no lo permite, se usa `wx`). Con `esperado`: sólo reemplaza si el contenido actual sigue teniendo esa huella (si no, 'cambio').
 * Entre la comprobación y el renombrado queda una ventana mínima (no hay candado entre procesos): se documenta como límite. Nunca sigue un enlace simbólico.
 */
export async function escribirDefinicionArchivo(dir: string, nombre: unknown, texto: unknown, esperado: unknown): Promise<EscrituraDefinicion> {
  if (!nombreDefinicionValido(nombre) || typeof texto !== 'string' || texto.length > MAX_DEFINICION || (esperado !== null && typeof esperado !== 'string')) return { ok: false, motivo: 'error', aviso: 'Datos no válidos' };
  const ruta = path.join(dir, nombre);
  try {
    const l = await fs.lstat(ruta).catch(() => null);
    if (l?.isSymbolicLink()) return { ok: false, motivo: 'error', aviso: 'La definición es un enlace simbólico: no se escribe' };
    if (esperado === null) {
      if (l) return { ok: false, motivo: 'existe' };
      const tmp = `${ruta}.${process.pid}.${Date.now()}.tmp`;
      try {
        await fs.writeFile(tmp, texto, { encoding: 'utf8', flag: 'wx' });
        try { await fs.link(tmp, ruta); }
        catch (e) {
          if (codigo(e) === 'EEXIST') return { ok: false, motivo: 'existe' };
          await fs.writeFile(ruta, texto, { encoding: 'utf8', flag: 'wx' });   // sin enlaces duros (algunas unidades): creación exclusiva directa
        }
      } finally { await fs.rm(tmp, { force: true }).catch(() => {}); }
    } else {
      if (!l || !l.isFile()) return { ok: false, motivo: 'cambio' };
      if (huellaDe(await fs.readFile(ruta, 'utf8')) !== esperado) return { ok: false, motivo: 'cambio' };
      await escrituraAtomica(ruta, texto);
    }
    return { ok: true, hash: huellaDe(texto), modificado: Math.floor((await fs.stat(ruta)).mtimeMs) };
  } catch (e) {
    if (codigo(e) === 'EACCES' || codigo(e) === 'EPERM' || codigo(e) === 'EROFS') return { ok: false, motivo: 'permiso' };
    if (codigo(e) === 'EEXIST') return { ok: false, motivo: 'existe' };
    return { ok: false, motivo: 'error', aviso: (e as Error).message };
  }
}

export async function puedeEscribirCarpeta(dir: string): Promise<boolean> {
  try { await fs.access(dir, fsConstants.W_OK); return (await fs.stat(dir)).isDirectory(); } catch { return false; }
}
