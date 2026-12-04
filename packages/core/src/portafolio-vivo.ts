import { colorValido } from './proyectos';
import { FORMATO_PORTAFOLIO, MAX_BYTES_PORTAFOLIO, VERSION_FORMATO_PORTAFOLIO, hayClavePeligrosa, nombreSimple, sinControl } from './portafolio-compartir';
import { nombreArchivoSeguro } from './zip';
import { tr } from './i18n';

/**
 * PORTAFOLIO COMPARTIDO VIVO. El equipo guarda UNA definición (`<nombre>.mdexa-portafolio.json`) en la carpeta compartida de sus
 * proyectos y cada persona la abre una vez. Es el mismo formato versionado del archivo de exportar/importar (versión 1): sólo añade,
 * por origen, una `ruta` RELATIVA a la carpeta donde vive la definición y una `revision` (contador). Los lectores anteriores ignoran
 * lo que no conocen, así que el archivo sigue sirviendo con «Importar» (con reconexión manual); por eso no hizo falta subir la versión.
 *
 * Qué viaja: nombre, orden de los orígenes (archivos y subcarpetas, por ruta relativa) y los colores como VALORES SUGERIDOS del equipo.
 * Qué NO viaja nunca: rutas absolutas, nombres de usuario, permisos, lo archivado, filtros, favoritas ni el color propio de cada persona.
 */
export const SUFIJO_DEFINICION = '.mdexa-portafolio.json';
export const MAX_ORIGENES_DEF = 200, MAX_RUTA = 1024, MAX_PROFUNDIDAD = 12;

export interface OrigenDef {
  tipo: 'archivo' | 'carpeta';
  /** Nombre del archivo o de la carpeta (el último componente de `ruta`; `.` = la carpeta de la definición, con el nombre que tenga) */
  nombre: string;
  /** Ruta relativa a la carpeta de la definición, con `/`; `.` sólo para la propia carpeta */
  ruta: string;
  /** Color sugerido (índice de la paleta) por nombre de archivo .md (en un archivo suelto, sólo el suyo) */
  colores?: Record<string, number>;
}
export interface DefinicionPortafolio { nombre: string; origenes: OrigenDef[]; revision: number }

export const claveOrigen = (o: { tipo: string; ruta: string }): string => `${o.tipo}:${o.ruta}`;

/** Nombre del archivo de definición de un portafolio: seguro, portable y con la extensión que ninguna carpeta lista como proyecto */
export const nombreArchivoDefinicion = (nombre: string): string => nombreArchivoSeguro(nombre, 'portafolio') + SUFIJO_DEFINICION;
export const esArchivoDefinicion = (nombre: string): boolean => nombre.toLowerCase().endsWith(SUFIJO_DEFINICION);

/** ¿Es una ruta relativa válida? Sin absolutos (`/x`, `C:\x`, `\\red`), sin `..`, sin `.` intermedios, sin vacíos, sin caracteres de control ni `\` */
export function rutaRelativaValida(ruta: unknown): ruta is string {
  if (typeof ruta !== 'string' || !ruta || ruta.length > MAX_RUTA || !sinControl(ruta)) return false;
  if (ruta === '.') return true;
  if (ruta.startsWith('/') || ruta.includes('\\') || /^[a-zA-Z]:/.test(ruta)) return false;
  const partes = ruta.split('/');
  return partes.length <= MAX_PROFUNDIDAD && partes.every(p => !!p && p !== '.' && p !== '..' && !!p.trim() && p.length <= 255);
}

/** Quita lo que no es portable de una lista de segmentos y la une; null si algún segmento no es válido (por ejemplo `..`) */
export function unirRuta(segmentos: readonly string[]): string | null {
  if (!segmentos.length) return '.';
  const r = segmentos.join('/');
  return rutaRelativaValida(r) ? r : null;
}

/** Huella corta de un texto (sólo para detectar que cambió; no es criptográfica) */
export function huellaTexto(texto: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) { const c = texto.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + '-' + texto.length.toString(36);
}

/** Texto del archivo de definición. Nunca lleva rutas absolutas ni nada personal. */
export function serializarDefinicion(d: DefinicionPortafolio, ahora: Date = new Date()): string {
  const origenes = d.origenes.map(o => {
    const r: Record<string, unknown> = { tipo: o.tipo, nombre: o.nombre, ruta: o.ruta };
    const cs = Object.fromEntries(Object.entries(o.colores ?? {}).filter(([, c]) => colorValido(c)).sort(([a], [b]) => a.localeCompare(b)));
    if (Object.keys(cs).length) r.colores = cs;
    return r;
  });
  return JSON.stringify({ formato: FORMATO_PORTAFOLIO, version: VERSION_FORMATO_PORTAFOLIO, revision: d.revision, exportado: ahora.toISOString(), nombre: d.nombre, origenes }, null, 2) + '\n';
}

export type ResultadoDefinicion = { ok: true; definicion: DefinicionPortafolio } | { ok: false; error: string };
const mal = (error: string): ResultadoDefinicion => ({ ok: false, error });
const simple = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** Valida con rigor el texto de una definición (tamaño, JSON, marca, versión, claves peligrosas, rutas relativas) y devuelve datos nuevos y limpios */
export function leerDefinicion(texto: string): ResultadoDefinicion {
  if (typeof texto !== 'string' || !texto.trim()) return mal(tr('El archivo está vacío.'));
  if (texto.length > MAX_BYTES_PORTAFOLIO) return mal(tr('El archivo es demasiado grande para ser un portafolio.'));
  let j: unknown;
  try { j = JSON.parse(texto.replace(/^﻿/, '')); } catch { return mal(tr('No es un archivo de portafolio de MDexa: el contenido no es JSON válido.')); }
  if (!simple(j) || j.formato !== FORMATO_PORTAFOLIO) return mal(tr('No es un archivo de portafolio de MDexa (falta la marca «{f}»).', { f: FORMATO_PORTAFOLIO }));
  if (hayClavePeligrosa(j)) return mal(tr('El archivo trae claves no permitidas y no se importó.'));
  if (typeof j.version !== 'number' || !Number.isInteger(j.version) || j.version < 1) return mal(tr('El archivo no indica una versión válida del formato.'));
  if (j.version > VERSION_FORMATO_PORTAFOLIO) return mal(tr('El archivo es de una versión más nueva de MDexa (formato {v}); actualiza la aplicación para importarlo.', { v: j.version }));
  if (typeof j.nombre !== 'string' || !j.nombre.trim() || j.nombre.length > 120 || !sinControl(j.nombre)) return mal(tr('El nombre del portafolio falta o no es válido (hasta {n} caracteres).', { n: 120 }));
  if (!Array.isArray(j.origenes)) return mal(tr('El archivo no trae la lista de orígenes.'));
  if (j.origenes.length > MAX_ORIGENES_DEF) return mal(tr('El portafolio trae demasiados orígenes (máximo {n}).', { n: MAX_ORIGENES_DEF }));
  const revision = typeof j.revision === 'number' && Number.isInteger(j.revision) && j.revision >= 0 ? j.revision : 0;
  const origenes: OrigenDef[] = [], vistos = new Set<string>();
  for (let i = 0; i < j.origenes.length; i++) {
    const o = j.origenes[i];
    if (!simple(o)) return mal(tr('El origen {n} no es válido.', { n: i + 1 }));
    if (o.tipo !== 'archivo' && o.tipo !== 'carpeta') return mal(tr('El origen {n} tiene un tipo desconocido (debe ser archivo o carpeta).', { n: i + 1 }));
    if (o.ruta === undefined) return mal(tr('El origen {n} no trae su ruta relativa: no es un portafolio compartido (usa Importar).', { n: i + 1 }));
    if (!rutaRelativaValida(o.ruta)) return mal(tr('El origen {n} tiene una ruta que no es relativa o no es válida: no se abre.', { n: i + 1 }));
    if (o.tipo === 'archivo' && (o.ruta === '.' || !/\.md$/i.test(o.ruta))) return mal(tr('El origen {n} es un archivo que no termina en .md.', { n: i + 1 }));
    const ultimo = o.ruta === '.' ? '' : o.ruta.split('/').pop()!;
    const nombre = typeof o.nombre === 'string' && nombreSimple(o.nombre) ? o.nombre.trim() : ultimo;
    if (!nombre) return mal(tr('El origen {n} no tiene un nombre válido.', { n: i + 1 }));
    const r: OrigenDef = { tipo: o.tipo, nombre, ruta: o.ruta };
    if (o.colores !== undefined && o.colores !== null) {
      if (!simple(o.colores) || Object.keys(o.colores).length > 1000) return mal(tr('Los colores del origen {n} no son válidos.', { n: i + 1 }));
      const colores: Record<string, number> = {};
      for (const [k, c] of Object.entries(o.colores)) {
        if (!nombreSimple(k) || !/\.md$/i.test(k) || typeof c !== 'number' || !colorValido(c)) return mal(tr('Los colores del origen {n} no son válidos.', { n: i + 1 }));
        colores[k] = c;
      }
      if (Object.keys(colores).length) r.colores = colores;
    }
    const k = claveOrigen(r);
    if (vistos.has(k)) continue;
    vistos.add(k); origenes.push(r);
  }
  return { ok: true, definicion: { nombre: j.nombre.trim(), origenes, revision } };
}

/* ---------------- fusión con control de concurrencia optimista ---------------- */

export interface ResultadoFusion { definicion: DefinicionPortafolio; /** Lo que no se pudo conciliar (ganó lo que ya estaba en el archivo; nada se pierde sin avisar) */ conflictos: string[] }

const igualColores = (a?: Record<string, number>, b?: Record<string, number>) => JSON.stringify(Object.entries(a ?? {}).sort()) === JSON.stringify(Object.entries(b ?? {}).sort());

/**
 * Fusión de tres vías por origen (clave tipo+ruta). `base` es lo último que esta persona leyó, `actual` lo que hay ahora en el archivo
 * (cambiado por otra persona) y `mia` lo que esta persona quiere dejar. Altas de ambos lados se unen; una baja explícita (estaba en
 * `base` y ya no en `mia`, o en `actual`) se respeta; el orden de `actual` manda y lo nuevo mío va al final. Un mismo dato cambiado
 * de forma distinta por ambos (nombre del portafolio, color de un archivo) es un conflicto: se queda lo de `actual` y se avisa.
 */
export function fusionarDefinicion(base: DefinicionPortafolio | null, actual: DefinicionPortafolio, mia: DefinicionPortafolio): ResultadoFusion {
  const conflictos: string[] = [];
  const kb = new Map((base?.origenes ?? []).map(o => [claveOrigen(o), o])), km = new Map(mia.origenes.map(o => [claveOrigen(o), o]));
  const out: OrigenDef[] = [];
  const enActual = new Set<string>();
  for (const o of actual.origenes) {
    const k = claveOrigen(o); enActual.add(k);
    if (base && kb.has(k) && !km.has(k)) continue;   // yo lo quité
    const m = km.get(k), b = kb.get(k);
    let colores = o.colores;
    if (m && base && !igualColores(m.colores, b?.colores)) {   // yo cambié colores
      if (!igualColores(o.colores, b?.colores) && !igualColores(o.colores, m.colores)) conflictos.push(tr('El color de «{n}» lo cambió otra persona a la vez: se conserva el suyo.', { n: o.nombre }));
      else colores = m.colores;
    }
    out.push({ ...o, ...(colores && Object.keys(colores).length ? { colores } : {}) });
    if (!colores || !Object.keys(colores).length) delete out[out.length - 1]!.colores;
  }
  for (const o of mia.origenes) {
    const k = claveOrigen(o);
    if (enActual.has(k)) continue;
    if (base && kb.has(k)) continue;   // otra persona lo quitó
    out.push(o);
  }
  let nombre = actual.nombre;
  if (mia.nombre !== (base?.nombre ?? mia.nombre)) {
    if (actual.nombre !== (base?.nombre ?? actual.nombre) && actual.nombre !== mia.nombre) conflictos.push(tr('El nombre del portafolio lo cambió otra persona a la vez: se conserva «{n}».', { n: actual.nombre }));
    else nombre = mia.nombre;
  }
  return { definicion: { nombre, origenes: out, revision: Math.max(actual.revision, base?.revision ?? 0) + 1 }, conflictos };
}

/** Colores que se ven: los del equipo (sugeridos) y, encima, los propios de esta persona */
export function coloresEfectivos(equipo?: Readonly<Record<string, number>>, local?: Readonly<Record<string, number>>): Record<string, number> {
  const r: Record<string, number> = {};
  for (const [k, v] of Object.entries(equipo ?? {})) if (colorValido(v)) r[k] = v;
  for (const [k, v] of Object.entries(local ?? {})) if (colorValido(v)) r[k] = v;
  return r;
}

/** Los orígenes de la definición que caen dentro de la carpeta y los que no (por nombre), según la ruta relativa de cada uno (null: fuera) */
export function repartirPorCarpeta<T extends { nombre: string }>(origenes: readonly T[], rutas: readonly (string | null)[]): { dentro: { origen: T; ruta: string }[]; fuera: T[] } {
  const dentro: { origen: T; ruta: string }[] = [], fuera: T[] = [];
  origenes.forEach((o, i) => { const r = rutas[i]; if (r && rutaRelativaValida(r)) dentro.push({ origen: o, ruta: r }); else fuera.push(o); });
  return { dentro, fuera };
}
