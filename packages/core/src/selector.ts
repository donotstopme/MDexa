import { candadoVigente } from './utilidades';
import { TTL_CANDADO } from './constantes';

/* ============ Selector de proyecto o portafolio (árbol del título de la cabecera) ============
 * Lógica pura: arma el árbol Portafolio > Proyectos (+ «Recientes»), marca lo actual, las migas y el teclado.
 * La app le pasa lo que ya sabe (store del Portafolio, sesión, recientes); aquí no se lee nada. */

export type EstadoLlave = 'libre' | 'mio' | 'otro';
export interface CandadoSel { estado: EstadoLlave; persona: string }
export interface ProyectoSel { ref: string; nombre: string; archivo: string; error: boolean; candado: CandadoSel }
export interface OrigenSel { id: string; nombre: string; tipo: 'archivo' | 'carpeta'; estado: 'ok' | 'permiso' | 'falta' | 'reconectar' }
export interface PortafolioSel { id: string; nombre: string; origenes: OrigenSel[]; proyectos: ProyectoSel[]; /** Aún no se leyeron sus orígenes */ sinLeer?: boolean }
export interface RecienteSel { indice: number; nombre: string; proyecto: string; actual: boolean }
/** El archivo abierto en la vista normal */
export interface AbiertoSel { archivo: string; proyecto: string }
/** De qué portafolio se abrió el proyecto actual (se guarda para mostrar las migas) */
export interface OrigenGuardado { portafolio: string; nombre: string; ref: string; archivo: string }

export interface NodoProyecto extends ProyectoSel { id: string; actual: boolean }
export interface AvisoOrigen { origen: string; estado: 'permiso' | 'falta' | 'reconectar' }
export interface NodoPortafolio { id: string; nombre: string; clave: string; cuenta: number; /** Su Resumen está abierto */ actual: boolean; sinLeer: boolean; proyectos: NodoProyecto[]; avisos: AvisoOrigen[] }
export interface NodoReciente { clave: string; indice: number; titulo: string; archivo: string; actual: boolean }
export interface Migas { portafolio: string; nombre: string; proyecto: string }
export interface ArbolSelector {
  portafolios: NodoPortafolio[];
  /** Archivos recientes que no están en ningún portafolio (el abierto va primero si no está en la lista) */
  recientes: NodoReciente[];
  migas: Migas | null;
  /** Clave de lo que está abierto ahora (para enfocarlo al abrir el panel); '' si nada */
  actual: string;
}

export const claveGrupoRecientes = 'g:recientes';
export const clavePortafolio = (id: string) => `p:${id}`;
export const claveProyecto = (portafolio: string, ref: string) => `y:${portafolio}\u0000${ref}`;
export const claveReciente = (indice: number) => `r:${indice}`;

const sinExt = (n: string) => n.replace(/\.md$/i, '');
const norm = (s: string) => s.trim().toLowerCase();
const tituloArchivo = (nombre: string, proyecto: string) => proyecto.trim() || sinExt(nombre);

/** Quién tiene el proyecto, según el candado leído (nada nuevo: sólo se interpreta) */
export function candadoDe(c: { usuario: string; desde: string; latido?: string } | null | undefined, usuario: string, ahora: number): CandadoSel {
  if (!c || !candadoVigente(c, ahora, TTL_CANDADO)) return { estado: 'libre', persona: '' };
  return { estado: c.usuario === usuario ? 'mio' : 'otro', persona: c.usuario };
}

const mismoProyecto = (p: ProyectoSel, a: AbiertoSel) => p.archivo === a.archivo && norm(p.nombre) === norm(tituloArchivo(a.archivo, a.proyecto));

/**
 * Las migas «Portafolio › Proyecto»: sólo si el archivo abierto sigue siendo el que se abrió desde ese portafolio.
 * Con el portafolio aún sin leer se confía en lo guardado (mismo archivo); ya leído, el portafolio debe existir y
 * seguir teniendo el proyecto (si sus orígenes no se pudieron leer, no se descarta).
 */
export function migasDe(origen: OrigenGuardado | null, abierto: AbiertoSel | null, portafolios: PortafolioSel[] | null): Migas | null {
  if (!origen || !abierto || origen.archivo !== abierto.archivo) return null;
  const proyecto = tituloArchivo(abierto.archivo, abierto.proyecto);
  const pf = portafolios?.find(p => p.id === origen.portafolio);
  if (portafolios && portafolios.length && !pf) return null;
  if (pf && !pf.sinLeer) {
    const esta = pf.proyectos.some(p => p.ref === origen.ref);
    const incompleto = pf.origenes.some(o => o.estado !== 'ok');
    if (!esta && !incompleto) return null;
  }
  return { portafolio: origen.portafolio, nombre: pf?.nombre || origen.nombre, proyecto };
}

export interface EntradaSelector {
  portafolios: PortafolioSel[];
  recientes: RecienteSel[];
  abierto: AbiertoSel | null;
  /** Portafolio cuyo Resumen está abierto ('' si estás en un proyecto) */
  enPortafolio: string;
  origen: OrigenGuardado | null;
  /** Aún no se listaron los portafolios guardados (no se descartan las migas por eso) */
  listo?: boolean;
}

const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, undefined, { numeric: true, sensitivity: 'base' });

export function construirSelector(e: EntradaSelector): ArbolSelector {
  const migas = migasDe(e.origen, e.enPortafolio ? null : e.abierto, e.listo === false ? null : e.portafolios);
  // qué proyecto está abierto: el del portafolio de origen y, si no hay, el primero que coincide por archivo y nombre
  let marca: { pf: string; ref: string } | null = null;
  if (e.abierto && !e.enPortafolio) {
    const dePf = migas ? e.portafolios.find(p => p.id === migas.portafolio)?.proyectos.find(p => p.ref === e.origen!.ref && mismoProyecto(p, e.abierto!)) : undefined;
    if (dePf) marca = { pf: migas!.portafolio, ref: dePf.ref };
    else for (const p of e.portafolios) { const y = p.proyectos.find(x => mismoProyecto(x, e.abierto!)); if (y) { marca = { pf: p.id, ref: y.ref }; break; } }
  }
  const portafolios: NodoPortafolio[] = e.portafolios.map(p => {
    const proyectos = [...p.proyectos].sort(porNombre).map(y => ({ ...y, id: claveProyecto(p.id, y.ref), actual: !!marca && marca.pf === p.id && marca.ref === y.ref }));
    return { id: p.id, nombre: p.nombre, clave: clavePortafolio(p.id), cuenta: proyectos.length, actual: e.enPortafolio === p.id, sinLeer: !!p.sinLeer, proyectos,
      avisos: p.origenes.filter(o => o.estado !== 'ok').map(o => ({ origen: o.nombre, estado: o.estado as 'permiso' | 'falta' | 'reconectar' })) };
  });
  const enAlgunPortafolio = (r: { nombre: string; proyecto: string }) =>
    e.portafolios.some(p => p.proyectos.some(y => y.archivo === r.nombre && norm(y.nombre) === norm(tituloArchivo(r.nombre, r.proyecto))));
  const recientes: NodoReciente[] = e.recientes.filter(r => !enAlgunPortafolio(r)).map(r => ({ clave: claveReciente(r.indice), indice: r.indice, titulo: tituloArchivo(r.nombre, r.proyecto), archivo: r.nombre, actual: false }));
  if (e.abierto && !e.enPortafolio && !marca) {
    const igual = recientes.find(r => r.actual === false && r.archivo === e.abierto!.archivo && norm(r.titulo) === norm(tituloArchivo(e.abierto!.archivo, e.abierto!.proyecto)));
    const conBandera = e.recientes.find(r => r.actual && recientes.some(x => x.indice === r.indice));
    const objetivo = (conBandera && recientes.find(x => x.indice === conBandera.indice)) || igual;
    if (objetivo) objetivo.actual = true;
    else recientes.unshift({ clave: claveReciente(-1), indice: -1, titulo: tituloArchivo(e.abierto.archivo, e.abierto.proyecto), archivo: e.abierto.archivo, actual: true });
  }
  const actual = e.enPortafolio ? clavePortafolio(e.enPortafolio)
    : marca ? claveProyecto(marca.pf, marca.ref) : recientes.find(r => r.actual)?.clave ?? '';
  return { portafolios, recientes, migas, actual };
}

/* ---------- Teclado ---------- */

export interface Fila { clave: string; nivel: 1 | 2; tipo: 'portafolio' | 'proyecto' | 'recientes' | 'reciente'; padre: string; /** Tiene hijos que se pliegan */ plegable: boolean }

/** Las filas que se ven (sin los hijos de lo plegado), en orden */
export function filasVisibles(a: ArbolSelector, plegados: ReadonlySet<string>): Fila[] {
  const filas: Fila[] = [];
  for (const p of a.portafolios) {
    filas.push({ clave: p.clave, nivel: 1, tipo: 'portafolio', padre: '', plegable: p.proyectos.length > 0 });
    if (!plegados.has(p.clave)) for (const y of p.proyectos) filas.push({ clave: y.id, nivel: 2, tipo: 'proyecto', padre: p.clave, plegable: false });
  }
  if (a.recientes.length) {
    filas.push({ clave: claveGrupoRecientes, nivel: 1, tipo: 'recientes', padre: '', plegable: true });
    if (!plegados.has(claveGrupoRecientes)) for (const r of a.recientes) filas.push({ clave: r.clave, nivel: 2, tipo: 'reciente', padre: claveGrupoRecientes, plegable: false });
  }
  return filas;
}

export type AccionTeclado = { foco?: string; plegar?: { clave: string; plegado: boolean }; elegir?: string; cerrar?: boolean };

/** Qué hace una tecla sobre el árbol: mover el foco, plegar o desplegar, elegir o cerrar (como el patrón «tree» de WAI-ARIA) */
export function teclaArbol(filas: Fila[], foco: string, tecla: string, plegados: ReadonlySet<string>): AccionTeclado | null {
  if (tecla === 'Escape') return { cerrar: true };
  if (!filas.length) return null;
  const i = Math.max(0, filas.findIndex(f => f.clave === foco)), f = filas[i]!;
  switch (tecla) {
    case 'ArrowDown': return { foco: filas[Math.min(filas.length - 1, i + 1)]!.clave };
    case 'ArrowUp': return { foco: filas[Math.max(0, i - 1)]!.clave };
    case 'Home': return { foco: filas[0]!.clave };
    case 'End': return { foco: filas[filas.length - 1]!.clave };
    case 'ArrowRight':
      if (f.plegable && plegados.has(f.clave)) return { plegar: { clave: f.clave, plegado: false } };
      if (f.plegable) { const h = filas[i + 1]; return h && h.padre === f.clave ? { foco: h.clave } : null; }
      return null;
    case 'ArrowLeft':
      if (f.plegable && !plegados.has(f.clave)) return { plegar: { clave: f.clave, plegado: true } };
      return f.padre ? { foco: f.padre } : null;
    case 'Enter': case ' ': return { elegir: f.clave };
    default: return null;
  }
}
