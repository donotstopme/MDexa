import { colorValido } from './proyectos';
import { nombreArchivoSeguro } from './zip';
import { tr } from './i18n';

/**
 * Compartir un portafolio entre computadoras. Un portafolio guardado en esta computadora apunta a handles (navegador) o a ids
 * de rutas (escritorio) que NO viajan. El archivo exportado lleva sólo lo portable: nombre del portafolio, para cada origen su
 * tipo, su nombre (el de la carpeta o del .md), una PISTA opcional de ruta (sólo en escritorio y sólo si la persona lo pide; nunca
 * da acceso por sí sola) y el color elegido de cada proyecto (por nombre de archivo, no por ids locales).
 */
export const FORMATO_PORTAFOLIO = 'mdexa-portafolio';
export const VERSION_FORMATO_PORTAFOLIO = 1;
export const EXTENSION_PORTAFOLIO = '.mdexa-portafolio.json';
/** Tamaño máximo del archivo que se acepta al importar */
export const MAX_BYTES_PORTAFOLIO = 256 * 1024;
const MAX_ORIGENES = 200, MAX_COLORES = 1000, MAX_NOMBRE = 255, MAX_PISTA = 1024, MAX_TITULO = 120;

export interface OrigenCompartido {
  tipo: 'archivo' | 'carpeta';
  nombre: string;
  /** Ruta completa en la computadora de origen: sólo es una sugerencia para abrir el selector en ese lugar */
  pista?: string;
  /** Color (índice de la paleta) por nombre de archivo .md (en un archivo suelto, sólo el suyo) */
  colores?: Record<string, number>;
  /** Nombres de archivo .md archivados en este origen (en un archivo suelto, sólo el suyo) */
  archivados?: string[];
}
export interface PortafolioCompartido { nombre: string; origenes: OrigenCompartido[] }

/** Lo que el almacén local sabe de un portafolio (ids opacos) */
export interface PortafolioLocal {
  nombre: string;
  origenes: { id: string; tipo: 'archivo' | 'carpeta'; nombre: string }[];
  /** ref -> color: el ref es `id` (archivo) o `id/archivo.md` (dentro de una carpeta) */
  colores?: Record<string, number>;
  /** refs archivados (mismo criterio que `colores`) */
  archivados?: string[];
}

/** Nombre del archivo que se descarga; no depende del idioma */
export const nombreArchivoPortafolio = (nombre: string): string => nombreArchivoSeguro(nombre, 'portafolio') + EXTENSION_PORTAFOLIO;

/** Arma lo que se exporta. `pistas` (id -> ruta) sólo se incluye si la persona lo decidió. */
export function exportarPortafolio(p: PortafolioLocal, pistas: Record<string, string> = {}, ahora: Date = new Date()): string {
  const origenes: OrigenCompartido[] = p.origenes.map(o => {
    const colores: Record<string, number> = {};
    for (const [ref, c] of Object.entries(p.colores ?? {})) {
      if (!colorValido(c)) continue;
      if (o.tipo === 'archivo' && ref === o.id) colores[o.nombre] = c;
      else if (o.tipo === 'carpeta' && ref.startsWith(o.id + '/')) colores[ref.slice(o.id.length + 1)] = c;
    }
    const archivados: string[] = [];
    for (const ref of p.archivados ?? []) {
      if (o.tipo === 'archivo' && ref === o.id) archivados.push(o.nombre);
      else if (o.tipo === 'carpeta' && ref.startsWith(o.id + '/')) archivados.push(ref.slice(o.id.length + 1));
    }
    const r: OrigenCompartido = { tipo: o.tipo, nombre: o.nombre };
    if (archivados.length) r.archivados = archivados.sort();
    const pista = pistas[o.id];
    if (typeof pista === 'string' && pista && pista.length <= MAX_PISTA && !/[\0\r\n]/.test(pista)) r.pista = pista;
    if (Object.keys(colores).length) r.colores = colores;
    return r;
  });
  return JSON.stringify({ formato: FORMATO_PORTAFOLIO, version: VERSION_FORMATO_PORTAFOLIO, exportado: ahora.toISOString(), nombre: p.nombre, origenes }, null, 2) + '\n';
}

export type ResultadoImportar = { ok: true; portafolio: PortafolioCompartido } | { ok: false; error: string };
const mal = (error: string): ResultadoImportar => ({ ok: false, error });
const simple = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
export const PELIGROSAS = ['__proto__', 'constructor', 'prototype'];
/** Busca claves peligrosas en todo el árbol (sin recorrer más de lo razonable) */
export function hayClavePeligrosa(x: unknown, prof = 0): boolean {
  if (prof > 6 || !x || typeof x !== 'object') return false;
  for (const k of Object.keys(x)) if (PELIGROSAS.includes(k) || hayClavePeligrosa((x as Record<string, unknown>)[k], prof + 1)) return true;
  return false;
}
export const sinControl = (s: string) => !/[\u0000-\u001f\u007f]/.test(s);
export const nombreSimple = (s: unknown): s is string => typeof s === 'string' && !!s.trim() && s.length <= MAX_NOMBRE && !/[\\/]/.test(s) && s !== '.' && s !== '..' && sinControl(s);

/** Valida con rigor el texto de un archivo de portafolio (versión, tipos, tamaños, claves peligrosas) y devuelve datos nuevos y limpios */
export function leerPortafolioCompartido(texto: string): ResultadoImportar {
  if (typeof texto !== 'string' || !texto.trim()) return mal(tr('El archivo está vacío.'));
  if (texto.length > MAX_BYTES_PORTAFOLIO) return mal(tr('El archivo es demasiado grande para ser un portafolio.'));
  let j: unknown;
  try { j = JSON.parse(texto.replace(/^﻿/, '')); } catch { return mal(tr('No es un archivo de portafolio de MDexa: el contenido no es JSON válido.')); }
  if (!simple(j) || j.formato !== FORMATO_PORTAFOLIO) return mal(tr('No es un archivo de portafolio de MDexa (falta la marca «{f}»).', { f: FORMATO_PORTAFOLIO }));
  if (hayClavePeligrosa(j)) return mal(tr('El archivo trae claves no permitidas y no se importó.'));
  if (typeof j.version !== 'number' || !Number.isInteger(j.version) || j.version < 1) return mal(tr('El archivo no indica una versión válida del formato.'));
  if (j.version > VERSION_FORMATO_PORTAFOLIO) return mal(tr('El archivo es de una versión más nueva de MDexa (formato {v}); actualiza la aplicación para importarlo.', { v: j.version }));
  if (typeof j.nombre !== 'string' || !j.nombre.trim() || j.nombre.length > MAX_TITULO || !sinControl(j.nombre)) return mal(tr('El nombre del portafolio falta o no es válido (hasta {n} caracteres).', { n: MAX_TITULO }));
  if (!Array.isArray(j.origenes)) return mal(tr('El archivo no trae la lista de orígenes.'));
  if (j.origenes.length > MAX_ORIGENES) return mal(tr('El portafolio trae demasiados orígenes (máximo {n}).', { n: MAX_ORIGENES }));
  const origenes: OrigenCompartido[] = [], vistos = new Set<string>();
  for (let i = 0; i < j.origenes.length; i++) {
    const o = j.origenes[i];
    if (!simple(o)) return mal(tr('El origen {n} no es válido.', { n: i + 1 }));
    if (o.tipo !== 'archivo' && o.tipo !== 'carpeta') return mal(tr('El origen {n} tiene un tipo desconocido (debe ser archivo o carpeta).', { n: i + 1 }));
    if (!nombreSimple(o.nombre)) return mal(tr('El origen {n} no tiene un nombre válido.', { n: i + 1 }));
    if (o.tipo === 'archivo' && !/\.md$/i.test(o.nombre)) return mal(tr('El origen {n} es un archivo que no termina en .md.', { n: i + 1 }));
    const r: OrigenCompartido = { tipo: o.tipo, nombre: o.nombre.trim() };
    if (o.pista !== undefined && o.pista !== null) {
      if (typeof o.pista !== 'string' || o.pista.length > MAX_PISTA || /[\0\r\n]/.test(o.pista)) return mal(tr('El origen {n} trae una ruta de ayuda no válida.', { n: i + 1 }));
      if (o.pista) r.pista = o.pista;
    }
    if (o.colores !== undefined && o.colores !== null) {
      if (!simple(o.colores)) return mal(tr('Los colores del origen {n} no son válidos.', { n: i + 1 }));
      const ks = Object.keys(o.colores);
      if (ks.length > MAX_COLORES) return mal(tr('El origen {n} trae demasiados colores.', { n: i + 1 }));
      const colores: Record<string, number> = {};
      for (const k of ks) {
        const c = o.colores[k];
        if (!nombreSimple(k) || !/\.md$/i.test(k) || typeof c !== 'number' || !colorValido(c)) return mal(tr('Los colores del origen {n} no son válidos.', { n: i + 1 }));
        colores[k] = c;
      }
      if (ks.length) r.colores = colores;
    }
    if (o.archivados !== undefined && o.archivados !== null) {
      if (!Array.isArray(o.archivados) || o.archivados.length > MAX_COLORES) return mal(tr('Los proyectos archivados del origen {n} no son válidos.', { n: i + 1 }));
      const arch: string[] = [];
      for (const k of o.archivados) {
        if (!nombreSimple(k) || !/\.md$/i.test(k)) return mal(tr('Los proyectos archivados del origen {n} no son válidos.', { n: i + 1 }));
        if (!arch.includes(k)) arch.push(k);
      }
      if (arch.length) r.archivados = arch;
    }
    const clave = r.tipo + '\0' + r.nombre.toLowerCase() + '\0' + (r.pista ?? '');
    if (vistos.has(clave)) continue;   // repetido: se ignora
    vistos.add(clave); origenes.push(r);
  }
  return { ok: true, portafolio: { nombre: j.nombre.trim(), origenes } };
}

/** Nombre que no choca con los existentes (sin distinguir mayúsculas): «X», «X (2)», «X (3)»… */
export function nombrePortafolioUnico(nombre: string, existentes: string[]): string {
  const usados = new Set(existentes.map(x => x.trim().toLowerCase()));
  let n = nombre.trim(), i = 1;
  const base = n;
  while (usados.has(n.toLowerCase())) n = `${base} (${++i})`;
  return n;
}

/** Nombre de archivo .md propuesto para un proyecto nuevo (seguro y portable; no depende del idioma) */
export const nombreMdProyecto = (proyecto: string): string => nombreArchivoSeguro(proyecto, 'proyecto') + '.md';

/** Quita lo que ya no corresponde cuando un origen pendiente se reconecta con otro id (cambia la clave de los colores) */
export function renombrarOrigenColores(colores: Record<string, number> | undefined, viejo: string, nuevo: string): Record<string, number> | undefined {
  if (!colores) return undefined;
  const r: Record<string, number> = {};
  for (const [k, v] of Object.entries(colores)) r[k === viejo ? nuevo : k.startsWith(viejo + '/') ? nuevo + k.slice(viejo.length) : k] = v;
  return Object.keys(r).length ? r : undefined;
}
