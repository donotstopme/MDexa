import type { Actividad, Aviso, Documento, EntradaBit, Hito, Nota } from './tipos';
import { exportarCsv } from './csv';
import { generarICS } from './ics';
import { SEPARADOR_PORTAFOLIO } from './portafolio-nombres';
import type { Fusion } from './portafolio';
import { sinNovedades, type Novedades } from './novedades';
import { SIN_NEGOCIO } from './constantes';
import { siguienteId } from './utilidades';
import { tr } from './i18n';

/* ============ Portafolio: favoritas, dependencias entre proyectos, novedades y mover actividades ============ */

/** Clave en este equipo de las favoritas de un proyecto: la misma que usa la vista normal de ese archivo */
export const claveFavoritas = (archivo: string, proyecto: string): string => `mdexa.favoritas|${archivo}|${proyecto}`;

type FavsPorProyecto = ReadonlyMap<string, ReadonlySet<number>>;

/** Las favoritas de todos los proyectos (ids originales) como ids del documento fusionado */
export function favsFusionadas(fusion: Fusion, porClave: FavsPorProyecto): Set<number> {
  const r = new Set<number>();
  for (const [k, v] of fusion.origen) if (porClave.get(v.clave)?.has(v.id)) r.add(k);
  return r;
}

/**
 * Alterna favoritas sobre ids fusionados (si todas lo son, las quita; si no, las agrega).
 * Devuelve sólo los proyectos que cambian, con su conjunto nuevo (ids originales).
 */
export function alternarFavsFusion(fusion: Fusion, porClave: FavsPorProyecto, ids: Iterable<number>): Map<string, Set<number>> {
  const origenes = [...ids].map(i => fusion.origen.get(i)).filter((o): o is { clave: string; id: number } => !!o);
  const quitar = origenes.length > 0 && origenes.every(o => porClave.get(o.clave)?.has(o.id));
  const r = new Map<string, Set<number>>();
  for (const o of origenes) {
    const s = r.get(o.clave) ?? new Set(porClave.get(o.clave) ?? []);
    if (quitar) s.delete(o.id); else s.add(o.id);
    r.set(o.clave, s);
  }
  return r;
}

/** Las dependencias sólo se guardan dentro de un proyecto: ¿estas dos actividades fusionadas son de proyectos distintos? */
export function dependenciaCruzada(fusion: Fusion, a: number, b: number): boolean {
  const x = fusion.origen.get(a), y = fusion.origen.get(b);
  return !!x && !!y && x.clave !== y.clave;
}
export const textoDependenciaCruzada = (): string => tr('Las dependencias sólo pueden ser dentro de un mismo proyecto');

/* ---------- novedades de todos los proyectos ---------- */

export interface NovedadesProyecto { clave: string; nov: Novedades; vistoFecha: string }
export interface NovedadesCombinadas {
  /** Con los ids y los negocios del documento fusionado */
  nov: Novedades;
  /** Desde cuándo se compara cada proyecto (su última visita) */
  vistoPorClave: Map<string, string>;
  /** Una eliminada se identifica con un número negativo en `nov.borradas`; aquí está su proyecto y su id original */
  borradas: Map<number, { clave: string; id: number }>;
}

/** Junta las novedades de cada proyecto (cada una contra su propia última visita) en una sola, sobre el documento fusionado */
export function combinarNovedades(partes: NovedadesProyecto[], fusion: Fusion): NovedadesCombinadas {
  const r = sinNovedades();
  const vistoPorClave = new Map<string, string>(), borradas = new Map<number, { clave: string; id: number }>();
  const actFus = new Map<string, number>(), avisoFus = new Map<string, number>();
  for (const [k, v] of fusion.origen) actFus.set(v.clave + '\0' + v.id, k);
  for (const [k, v] of fusion.origenAviso) avisoFus.set(v.clave + '\0' + v.id, k);
  const porId = new Map(fusion.doc.actividades.map(a => [a.id, a]));
  let sigBorrada = 0;
  for (const p of partes) {
    vistoPorClave.set(p.clave, p.vistoFecha);
    const act = (a: Actividad): Actividad | undefined => { const k = actFus.get(p.clave + '\0' + a.id); return k === undefined ? undefined : porId.get(k); };
    const nota = new Map<Nota, Nota>();
    const mapNota = (n: Nota): Nota | undefined => {
      if (nota.has(n)) return nota.get(n);
      const k = actFus.get(p.clave + '\0' + n.act); const x = k === undefined ? undefined : { ...n, act: k };
      if (x) nota.set(n, x);
      return x;
    };
    const aviso = new Map<Aviso, Aviso>();
    const mapAviso = (a: Aviso): Aviso | undefined => {
      if (aviso.has(a)) return aviso.get(a);
      const k = avisoFus.get(p.clave + '\0' + a.id), x = k === undefined ? undefined : fusion.doc.avisos.find(y => y.id === k);
      if (x) aviso.set(a, x);
      return x;
    };
    for (const a of p.nov.nuevas) { const f = act(a); if (f) { r.nuevas.push(f); r.porId[f.id] = { tipo: 'nueva', campos: [] }; } }
    for (const c of p.nov.cambios) { const f = act(c.a); if (f) { r.cambios.push({ a: f, campos: c.campos }); r.porId[f.id] = { tipo: 'cambio', campos: c.campos }; } }
    for (const b of p.nov.borradas) {
      const id = fusion.fantasmas.get(p.clave + '\0' + b.id) ?? -(1e6 + ++sigBorrada), nombre = fusion.nombres.get(p.clave) ?? '', neg = String(b.negocio || '');
      borradas.set(id, { clave: p.clave, id: b.id });
      r.borradas.push({ ...b, id, negocio: neg && neg !== SIN_NEGOCIO ? nombre + SEPARADOR_PORTAFOLIO + neg : nombre });
    }
    for (const n of p.nov.notas) { const x = mapNota(n); if (x) r.notas.push(x); }
    for (const n of p.nov.menciones) { const x = mapNota(n); if (x) r.menciones.push(x); }
    for (const a of p.nov.avisos) { const x = mapAviso(a); if (x) r.avisos.push(x); }
    for (const a of p.nov.avisosMenciones) { const x = mapAviso(a); if (x) r.avisosMenciones.push(x); }
  }
  r.notas.sort((a, b) => b.fecha.localeCompare(a.fecha)); r.menciones.sort((a, b) => b.fecha.localeCompare(a.fecha));
  r.total = r.nuevas.length + r.cambios.length + r.borradas.length + r.notas.length + r.avisos.length;
  return { nov: r, vistoPorClave, borradas };
}

/* ---------- mover actividades a otro proyecto ---------- */

export interface Movida { de: number; a: number; nombre: string }
export interface Rechazada { id: number; nombre: string; motivo: string }
export interface ResultadoCopia {
  /** El proyecto destino con las actividades ya dadas de alta */
  doc: Documento;
  movidas: Movida[];
  rechazadas: Rechazada[];
  /** Cuántas perdieron dependencias y hito (no viajan: son del proyecto de origen) */
  sinDependencias: number;
  sinHito: number;
}

const nombreCorto = (a: Pick<Actividad, 'actividad'>) => a.actividad.split('\n')[0]!;
const nota = (usuario: string, detalle: string, ahora: Date): EntradaBit =>
  ({ fecha: ahora.toISOString(), autor: usuario || 'Sin nombre', act: null, accion: 'movió', campos: [], detalle });

/**
 * Paso 1 de mover: da de alta en `destino` copias de las actividades de `origen` con id nuevo del destino.
 * Conservan negocio, datos, etiquetas, subtareas y notas; NO llevan dependencias ni hito (son del proyecto de origen) y
 * las que tienen imágenes no se mueven (los archivos viven junto al proyecto de origen). Anota cada una en la bitácora del destino.
 */
export function copiarAOtroProyecto(origen: Documento, destino: Documento, ids: Iterable<number>, nombreOrigen: string, usuario: string, ahora: Date = new Date()): ResultadoCopia {
  const quieren = new Set(ids);
  let d: Documento = { ...destino, actividades: [...destino.actividades], notas: [...destino.notas], bitacora: [...destino.bitacora], coloresEtq: { ...destino.coloresEtq } };
  const movidas: Movida[] = [], rechazadas: Rechazada[] = [];
  let sinDependencias = 0, sinHito = 0;
  for (const a of origen.actividades.filter(x => quieren.has(x.id)).sort((x, y) => x.id - y.id)) {
    const nombre = nombreCorto(a);
    if (origen.imagenes.some(i => i.act === a.id)) { rechazadas.push({ id: a.id, nombre, motivo: tr('tiene imágenes, que viven en la carpeta de su proyecto y no se copian al otro') }); continue; }
    const id = siguienteId(d);
    const n: Actividad = { ...a, id, depende: [], etiquetas: [...a.etiquetas] };
    if (a.subtareas) n.subtareas = a.subtareas.map(s => ({ ...s }));
    delete n.hito;
    if (a.depende.length) sinDependencias++;
    if (a.hito !== undefined) sinHito++;
    for (const t of a.etiquetas) if (origen.coloresEtq[t] && !(t in d.coloresEtq)) d.coloresEtq[t] = origen.coloresEtq[t]!;
    d = {
      ...d, actividades: [...d.actividades, n],
      notas: [...d.notas, ...origen.notas.filter(x => x.act === a.id).map(x => ({ ...x, act: id }))],
      bitacora: [...d.bitacora, nota(usuario, `«${nombre}» (#${a.id}) ← ${nombreOrigen}`, ahora)],
    };
    movidas.push({ de: a.id, a: id, nombre });
  }
  return { doc: d, movidas, rechazadas, sinDependencias, sinHito };
}

/** Paso 2 de mover: quita del origen las que ya quedaron en el destino (y sus notas) y lo anota en su bitácora */
export function quitarMovidas(origen: Documento, movidas: Movida[], nombreDestino: string, usuario: string, ahora: Date = new Date()): Documento {
  const fuera = new Set(movidas.map(m => m.de));
  if (!fuera.size) return origen;
  return {
    ...origen,
    actividades: origen.actividades.filter(a => !fuera.has(a.id)).map(a => (a.depende.some(x => fuera.has(x)) ? { ...a, depende: a.depende.filter(x => !fuera.has(x)) } : a)),
    notas: origen.notas.filter(n => !fuera.has(n.act)),
    bitacora: [...origen.bitacora, ...movidas.map(m => nota(usuario, `«${m.nombre}» (#${m.de}) → ${nombreDestino} (#${m.a})`, ahora))],
  };
}

/* ---------- exportar: CSV y .ics del conjunto ---------- */

/** Reparte actividades del documento fusionado por proyecto, con sus ids y objetos originales (de `docs`, los documentos reales) */
function porProyecto<T extends { id: number }>(origen: Map<number, { clave: string; id: number }>, lista: { id: number }[], docs: ReadonlyMap<string, Documento>, de: (d: Documento) => T[]): Map<string, T[]> {
  const r = new Map<string, T[]>();
  for (const x of lista) {
    const o = origen.get(x.id), d = o && docs.get(o.clave), real = o && d ? de(d).find(y => y.id === o.id) : undefined;
    if (o && real) r.set(o.clave, [...(r.get(o.clave) ?? []), real]);
  }
  return r;
}

/**
 * CSV del conjunto: el mismo de cada proyecto (con sus ids y negocios originales, así que cada bloque se puede volver a importar a su proyecto)
 * con una columna «Proyecto» al principio. Los proyectos van en el orden de `fusion.nombres`.
 */
export function exportarCsvPortafolio(fusion: Fusion, docs: ReadonlyMap<string, Documento>, lista: Actividad[], conNotas: boolean, h?: string): string {
  const reparto = porProyecto(fusion.origen, lista, docs, d => d.actividades);
  const filas: string[] = [];
  let cab = '';
  for (const [clave, nombre] of fusion.nombres) {
    const acts = reparto.get(clave), d = docs.get(clave);
    if (!acts?.length || !d) continue;
    const [encab, ...cuerpo] = exportarCsv(d, acts, conNotas, h).replace(/^\uFEFF/, '').split('\r\n').filter(Boolean);
    if (!cab) cab = encab!;
    for (const f of cuerpo) filas.push(`"${nombre.replace(/"/g, '""')}",${f}`);
  }
  return '\uFEFF' + [`"${tr('Proyecto')}",${cab || ''}`, ...filas].join('\r\n') + '\r\n';
}

/** .ics del conjunto: los eventos de cada proyecto igual que en su propio .ics (mismos UID), en un solo calendario con el nombre del portafolio */
export function generarICSPortafolio(fusion: Fusion, docs: ReadonlyMap<string, Documento>, acts: Actividad[], hitos: Hito[], alarma: boolean, nombrePortafolio: string, ahora: Date = new Date()): string {
  const ra = porProyecto(fusion.origen, acts, docs, d => d.actividades), rh = porProyecto(fusion.origenHito, hitos, docs, d => d.hitos);
  const eventos: string[] = [];
  for (const [clave, nombre] of fusion.nombres) {
    const d = docs.get(clave);
    if (!d || (!ra.get(clave)?.length && !rh.get(clave)?.length)) continue;
    const l = generarICS(d, ra.get(clave) ?? [], alarma, nombre, ahora, rh.get(clave) ?? [], nombre).split('\r\n');
    const i = l.indexOf('BEGIN:VEVENT'), j = l.lastIndexOf('END:VCALENDAR');
    if (i >= 0) eventos.push(...l.slice(i, j));
  }
  const cal = nombrePortafolio.replace(/\\/g, '\\\\').replace(/[;,]/g, m => '\\' + m);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MDexa//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${cal}`, ...eventos, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
