import { normaliza } from './utilidades';
import { SEPARADOR_PORTAFOLIO, proyectoDeNegocio } from './portafolio-nombres';

/* ============ Color de cada proyecto del Portafolio (automático; la persona puede elegir otro, sólo en su equipo) ============ */

export interface TonosProyecto {
  /** Color de acento: punto, borde, barra */
  pt: string;
  /** Texto de la etiqueta (contraste ≥ 4.5 sobre `bg`) */
  fg: string;
  /** Fondo de la etiqueta (el acento diluido sobre el fondo de las tarjetas del tema) */
  bg: string;
}
export interface ColorProyecto { nombre: string; claro: TonosProyecto; oscuro: TonosProyecto }

/** Paleta fija de 10 colores distinguibles. `bg` ya es el acento al 14 % (claro) o 18 % (oscuro) sobre #fff o #1b2028. */
export const PALETA_PROYECTOS: readonly ColorProyecto[] = [
  { nombre: 'azul', claro: { pt: '#2f6fed', fg: '#285fcc', bg: '#e2ebfc' }, oscuro: { pt: '#7aa2ff', fg: '#7da4ff', bg: '#2c374f' } },
  { nombre: 'naranja', claro: { pt: '#e07b13', fg: '#9d560d', bg: '#fbedde' }, oscuro: { pt: '#f38744', fg: '#f38744', bg: '#42332d' } },
  { nombre: 'morado', claro: { pt: '#7c4dff', fg: '#6d44e0', bg: '#ede6ff' }, oscuro: { pt: '#a48afb', fg: '#ab93fb', bg: '#34334e' } },
  { nombre: 'turquesa', claro: { pt: '#0d9488', fg: '#0a736a', bg: '#ddf0ee' }, oscuro: { pt: '#2ed3b7', fg: '#2ed3b7', bg: '#1e4042' } },
  { nombre: 'magenta', claro: { pt: '#d6336c', fg: '#b82c5d', bg: '#f9e2ea' }, oscuro: { pt: '#f670c7', fg: '#f676c9', bg: '#422e45' } },
  { nombre: 'verde', claro: { pt: '#5fa31c', fg: '#437214', bg: '#e9f2df' }, oscuro: { pt: '#8bd24a', fg: '#8bd24a', bg: '#2f402e' } },
  { nombre: 'café', claro: { pt: '#8a5a2b', fg: '#8a5a2b', bg: '#efe8e1' }, oscuro: { pt: '#d0a06a', fg: '#d0a06a', bg: '#3c3734' } },
  { nombre: 'pizarra', claro: { pt: '#64748b', fg: '#58667a', bg: '#e9ecef' }, oscuro: { pt: '#a9b6c9', fg: '#a9b6c9', bg: '#353b45' } },
  { nombre: 'celeste', claro: { pt: '#0ea5e9', fg: '#096d9a', bg: '#ddf2fc' }, oscuro: { pt: '#5fc4f5', fg: '#5fc4f5', bg: '#273e4d' } },
  { nombre: 'dorado', claro: { pt: '#c9a100', fg: '#816700', bg: '#f7f2db' }, oscuro: { pt: '#fac515', fg: '#fac515', bg: '#433e25' } },
];
export const N_COLORES_PROYECTO = PALETA_PROYECTOS.length;

/** Hash determinista (FNV-1a de 32 bits) del nombre sin acentos ni mayúsculas */
export function hashNombre(nombre: string): number {
  let h = 0x811c9dc5;
  for (const c of normaliza(nombre)) { h ^= c.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** Color de un proyecto sólo por su nombre (índice de la paleta) */
export const colorProyecto = (nombre: string): number => hashNombre(nombre) % N_COLORES_PROYECTO;

/** ¿Es un índice válido de la paleta? */
export const colorValido = (c: unknown): c is number => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < N_COLORES_PROYECTO;

/**
 * Colores de un conjunto de proyectos. Los que la persona eligió (`elegidos`: nombre → índice de la paleta, sólo en este equipo)
 * se respetan tal cual, aunque se repitan. Los demás parten del que les toca por su nombre y, si ya lo tiene otro, pasan al
 * siguiente libre: los automáticos evitan los elegidos y se recorren por nombre, así el resultado no depende del orden de entrada.
 * Con 10 proyectos o menos, ningún automático choca con otro color.
 */
export function asignarColores(nombres: Iterable<string>, elegidos?: ReadonlyMap<string, number>): Map<string, number> {
  const unicos = [...new Set(nombres)].sort((a, b) => normaliza(a).localeCompare(normaliza(b)) || a.localeCompare(b));
  const usados = new Set<number>(), r = new Map<string, number>();
  for (const n of unicos) { const c = elegidos?.get(n); if (colorValido(c)) { usados.add(c); r.set(n, c); } }
  for (const n of unicos) {
    if (r.has(n)) continue;
    let c = colorProyecto(n);
    if (usados.size < N_COLORES_PROYECTO) while (usados.has(c)) c = (c + 1) % N_COLORES_PROYECTO;
    usados.add(c); r.set(n, c);
  }
  return r;
}

/** Colores elegidos por clave de proyecto (ref) → por nombre con que se muestra, descartando índices que no son de la paleta */
export function elegidosPorNombre(nombres: Iterable<[string, string]>, porClave?: Readonly<Record<string, number>>): Map<string, number> {
  const r = new Map<string, number>();
  for (const [clave, nombre] of nombres) { const c = porClave?.[clave]; if (colorValido(c)) r.set(nombre, c); }
  return r;
}

/** Quita las elecciones de color de los proyectos de un origen (su ref es el id del origen o `id/archivo`) */
export function sinColoresDeOrigen(porClave: Readonly<Record<string, number>> | undefined, origenId: string): Record<string, number> | undefined {
  if (!porClave) return porClave as undefined;
  const r = Object.fromEntries(Object.entries(porClave).filter(([ref]) => ref !== origenId && !ref.startsWith(origenId + '/')));
  return Object.keys(r).length ? r : undefined;
}

/** Nombre del proyecto de un negocio del documento fusionado («Proyecto › Negocio»); '' si no lo trae */
export const proyectoDe = (negocio: string): string => ((negocio || '').includes(SEPARADOR_PORTAFOLIO) ? proyectoDeNegocio(negocio) : '');

/** El negocio sin el prefijo del proyecto («Proyecto › Compras» → «Compras»; el negocio que es sólo el proyecto → '') */
export function negocioSinProyecto(negocio: string): string {
  const n = negocio || '', i = n.indexOf(SEPARADOR_PORTAFOLIO);
  return i < 0 ? n : n.slice(i + SEPARADOR_PORTAFOLIO.length);
}

/** En el documento fusionado, las dos partes de un negocio: el proyecto y el negocio propio ('' si la actividad no tiene negocio en su proyecto) */
export function partesNegocio(negocio: string): { proyecto: string; negocio: string } {
  const n = negocio || '';
  return { proyecto: proyectoDeNegocio(n), negocio: n.includes(SEPARADOR_PORTAFOLIO) ? negocioSinProyecto(n) : '' };
}

/** Negocios agrupados por proyecto, con los proyectos en orden alfabético (para el panel de negocios) */
export function agruparPorProyecto<T extends { negocio: string }>(items: T[], conocidos: Iterable<string> = []): { proyecto: string; items: T[] }[] {
  const m = new Map<string, T[]>();
  for (const p of conocidos) m.set(p, []);
  for (const it of items) { const p = proyectoDeNegocio(it.negocio); m.set(p, [...(m.get(p) ?? []), it]); }
  return [...m].map(([proyecto, items]) => ({ proyecto, items })).sort((a, b) => normaliza(a.proyecto).localeCompare(normaliza(b.proyecto)));
}

/* ----- contraste y CSS ----- */
const rgb = (h: string): [number, number, number] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const lum = (h: string) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = rgb(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
/** Razón de contraste WCAG entre dos colores #rrggbb */
export const contraste = (a: string, b: string): number => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const reglas = (i: number, t: TonosProyecto) => `--pf:${t.pt};--pf-fg:${t.fg};--pf-bg:${t.bg}`;
/** Las reglas `.pfc0`…`.pfc9`. `auto` sigue el tema del sistema como el resto de la hoja; `claro` y `oscuro` lo fijan (reportes y pruebas). */
export function cssPaletaProyectos(modo: 'auto' | 'claro' | 'oscuro' = 'auto'): string {
  const cl = PALETA_PROYECTOS.map((p, i) => `.pfc${i}{${reglas(i, p.claro)}}`).join('\n');
  if (modo === 'claro') return cl;
  const os = (pre: string) => PALETA_PROYECTOS.map((p, i) => `${pre}.pfc${i}{${reglas(i, p.oscuro)}}`).join(' ');
  if (modo === 'oscuro') return PALETA_PROYECTOS.map((p, i) => `.pfc${i}{${reglas(i, p.oscuro)}}`).join('\n');
  return `${cl}\n@media (prefers-color-scheme: dark){${os(':root:not([data-tema=claro]) ')}}\n${os(':root[data-tema=oscuro] ')}`;
}

/** El proyecto de un hito de la vista combinada (sus negocios llevan el prefijo del proyecto; todos son del mismo) */
export function proyectoDeHito(h: { negocios: string[] }): string {
  return partesNegocio(h.negocios[0] ?? '').proyecto;
}
