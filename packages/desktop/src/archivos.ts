import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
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
