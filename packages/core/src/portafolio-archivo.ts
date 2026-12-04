/**
 * Archivar proyectos de un Portafolio. Un proyecto archivado sigue en el portafolio (su origen no se quita) pero se oculta del
 * Resumen, de las vistas combinadas, de las alertas, de los reportes y del selector. Sólo se guarda en ESTE equipo, junto al color
 * elegido de cada proyecto (nunca en el .md), por `ref` (el id del origen o `id/archivo.md` dentro de una carpeta), no por nombre.
 * Los datos antiguos sin el campo equivalen a «nada archivado».
 */

/** ¿Ese ref está archivado? */
export const esArchivado = (archivados: readonly string[] | undefined, ref: string): boolean => !!archivados && archivados.includes(ref);

/** Lista nueva con el ref archivado (`si`) o desarchivado; `undefined` si queda vacía (el campo se omite al guardar) */
export function conArchivado(archivados: readonly string[] | undefined, ref: string, si: boolean): string[] | undefined {
  const s = new Set(archivados ?? []);
  if (si) s.add(ref); else s.delete(ref);
  return s.size ? [...s].sort() : undefined;
}

const deOrigen = (ref: string, origen: string) => ref === origen || ref.startsWith(origen + '/');

/** Quita lo archivado que pertenece a un origen que se quitó del portafolio */
export function sinArchivadosDeOrigen(archivados: readonly string[] | undefined, origen: string): string[] | undefined {
  const r = (archivados ?? []).filter(x => !deOrigen(x, origen));
  return r.length ? r : undefined;
}

/** Un origen pendiente se reconectó con otro id: lo archivado lo sigue */
export function renombrarOrigenArchivados(archivados: readonly string[] | undefined, viejo: string, nuevo: string): string[] | undefined {
  if (!archivados) return undefined;
  const r = archivados.map(x => (x === viejo ? nuevo : x.startsWith(viejo + '/') ? nuevo + x.slice(viejo.length) : x));
  return r.length ? r : undefined;
}

/** Separa los proyectos visibles de los archivados (el orden de cada grupo se conserva) */
export function dividirArchivados<T extends { ref: string }>(proyectos: readonly T[], archivados: readonly string[] | undefined): { visibles: T[]; archivados: T[] } {
  const visibles: T[] = [], arch: T[] = [];
  for (const p of proyectos) (esArchivado(archivados, p.ref) ? arch : visibles).push(p);
  return { visibles, archivados: arch };
}
