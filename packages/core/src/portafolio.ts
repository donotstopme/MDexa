import type { Actividad, Aviso, Documento, EntradaBit, Hito } from './tipos';
import { analizarMeta, type AnalisisMeta } from './lista';
import { proximosHitos, type EstadoHito } from './hitos';
import { estadoAviso } from './avisos';
import { bloqueada } from './dependencias';
import { candadoVigente, hoy as hoyDe, normaliza } from './utilidades';
import { SIN_NEGOCIO, TTL_CANDADO } from './constantes';
import { SEPARADOR_PORTAFOLIO, proyectoDeNegocio } from './portafolio-nombres';

/* ============ Portafolio: varios proyectos a la vez (sólo lectura) ============ */

/** ¿El texto parece un archivo de proyecto de MDexa? Pide la clave `Proyecto` o la de versión en el encabezado y una tabla con columna Actividad (como lo lee `parseMD`). */
export function esArchivoMDexa(texto: string): boolean {
  let clave = false, tabla = false;
  for (const linea of texto.split(/\r?\n/)) {
    const l = linea.trim();
    if (l.startsWith('|')) {
      if (l.replace(/^\|/, '').replace(/\|$/, '').split('|').map(normaliza).includes('actividad')) tabla = true;
    } else {
      const m = l.match(/^[-*]\s*([^:]+?)\s*:/);
      if (m && ['proyecto', 'version de mdexa', 'version del gestor'].includes(normaliza(m[1]))) clave = true;
    }
    if (clave && tabla) return true;
  }
  return false;
}

export interface ResumenProyecto {
  nombre: string; metaInicio: string; metaFin: string;
  conteos: { total: number; backlog: number; planeadas: number; enProgreso: number; terminadas: number; canceladas: number; vencidas: number; bloqueadas: number };
  /** Terminadas sobre las que cuentan (sin Backlog ni canceladas), como la tarjeta de meta */
  avance: { pct: number; terminadas: number; medibles: number };
  /** % del tiempo de la meta transcurrido; null si no hay meta de inicio y fin */
  tiempoPct: number | null;
  ritmo: AnalisisMeta['ritmo'];
  proximosHitos: { id: number; nombre: string; fecha: string; estado: EstadoHito; pct: number }[];
  /** Candado vigente (alguien editando ahora) */
  editando: { usuario: string; desde: string } | null;
  avisosVigentes: number;
}

export function resumenProyecto(doc: Documento, hoy: string = hoyDe(), ahora: number = Date.now()): ResumenProyecto {
  const x = analizarMeta(doc, hoy), c = x.cuenta;
  const c0 = doc.candado;
  return {
    nombre: doc.meta.proyecto, metaInicio: doc.meta.inicio, metaFin: doc.meta.fin,
    conteos: {
      total: x.total, backlog: c['Backlog'] || 0, planeadas: c['Planeado'] || 0, enProgreso: c['En progreso'] || 0,
      terminadas: c['Terminado'] || 0, canceladas: c['Cancelado'] || 0, vencidas: x.vencidas,
      bloqueadas: doc.actividades.filter(a => bloqueada(doc.actividades, a)).length,
    },
    avance: { pct: x.pctAv, terminadas: x.terminadas, medibles: x.medibles },
    tiempoPct: x.tiempo ? x.tiempo.pct : null,
    ritmo: x.ritmo,
    proximosHitos: proximosHitos(doc, hoy).slice(0, 2).map(({ h, info }) => ({ id: h.id, nombre: h.nombre, fecha: h.fecha, estado: info.estado, pct: info.pct })),
    editando: c0 && candadoVigente(c0, ahora, TTL_CANDADO) ? { usuario: c0.usuario, desde: c0.desde } : null,
    avisosVigentes: doc.avisos.filter(a => estadoAviso(a, hoy) === 'vigente').length,
  };
}

export interface ProyectoEntrada { clave: string; nombre: string; doc: Documento }
export interface Fusion {
  doc: Documento;
  origen: Map<number, { clave: string; id: number }>;
  /** id de hito fusionado → proyecto e id original */
  origenHito: Map<number, { clave: string; id: number }>;
  /** id de aviso fusionado → proyecto e id original */
  origenAviso: Map<number, { clave: string; id: number }>;
  /** Actividad ya borrada (`clave\0id` original) → número negativo con que aparece en la bitácora fusionada */
  fantasmas: Map<string, number>;
  /** id de hito fusionado → nombre real en su proyecto (sólo los que se muestran con el proyecto entre paréntesis por repetirse) */
  nombreHitoReal?: Map<number, string>;
  /** clave del proyecto → nombre con que se muestra (prefijo de sus negocios) */
  nombres: Map<string, string>;
}

/**
 * Documento combinado para las vistas (no se guarda tal cual: lo editado se reparte a cada proyecto con `aplicarCambioFusion`).
 * Ids nuevos consecutivos; `origen` dice de dónde viene cada uno. Con `previo`, lo que ya tenía id lo conserva (la selección y
 * los diálogos abiertos no se descuadran cuando un proyecto gana o pierde actividades) y lo nuevo recibe ids por encima del mayor.
 */
export function fusionar(proyectos: ProyectoEntrada[], previo?: Fusion): Fusion {
  const origen = new Map<number, { clave: string; id: number }>(), origenHito = new Map<number, { clave: string; id: number }>(), origenAviso = new Map<number, { clave: string; id: number }>(), nombres = new Map<string, string>();
  const actividades: Actividad[] = [], hitos: Hito[] = [];
  const doc: Documento = {
    actividades, hitos, notas: [], imagenes: [], coloresEtq: {}, bitacora: [], avisos: [], extra: [], candado: null,
    meta: { proyecto: 'Portafolio', inicio: '', fin: '', version: 0 },
  };
  const usados = new Map<string, number>();
  const idPrevio = (m: Map<number, { clave: string; id: number }> | undefined) => new Map([...(m ?? [])].map(([k, v]) => [v.clave + '\0' + v.id, k] as const));
  const prevAct = idPrevio(previo?.origen), prevHito = idPrevio(previo?.origenHito), prevAviso = idPrevio(previo?.origenAviso);
  let sigAct = Math.max(0, ...(previo?.origen.keys() ?? [])), sigHito = Math.max(0, ...(previo?.origenHito.keys() ?? [])), sigAviso = Math.max(0, ...(previo?.origenAviso?.keys() ?? []));
  const bitacora: EntradaBit[] = [], fantasmas = new Map<string, number>();
  for (const p of proyectos) {
    const d = p.doc, base = (p.nombre.trim() || d.meta.proyecto || p.clave).split(SEPARADOR_PORTAFOLIO).join(' - ');
    const veces = (usados.get(base) || 0) + 1; usados.set(base, veces);
    const nombre = veces > 1 ? `${base} (${veces})` : base;
    nombres.set(p.clave, nombre);
    const pref = (n: string) => (n ? nombre + SEPARADOR_PORTAFOLIO + n : nombre);
    const idAct = new Map<number, number>(), idHito = new Map<number, number>();
    d.actividades.forEach(a => { const k = prevAct.get(p.clave + '\0' + a.id) ?? ++sigAct; idAct.set(a.id, k); origen.set(k, { clave: p.clave, id: a.id }); });
    d.hitos.forEach(h => { const k = prevHito.get(p.clave + '\0' + h.id) ?? ++sigHito; idHito.set(h.id, k); origenHito.set(k, { clave: p.clave, id: h.id }); });
    for (const a of d.actividades) {
      const n: Actividad = {
        ...a, id: idAct.get(a.id)!, negocio: pref(a.negocio),
        depende: a.depende.map(x => idAct.get(x)).filter((x): x is number => x !== undefined),
        etiquetas: [...a.etiquetas], subtareas: a.subtareas ? a.subtareas.map(s => ({ ...s })) : undefined,
      };
      if (!n.subtareas) delete n.subtareas;
      if (a.hito !== undefined) { const h = idHito.get(a.hito); if (h !== undefined) n.hito = h; else delete n.hito; }
      actividades.push(n);
    }
    // un hito sin negocios aplica a todos los de SU proyecto: se expresa con ellos
    const negociosProyecto = [...new Set(d.actividades.map(a => pref(a.negocio)))];
    for (const h of d.hitos) {
      const n: Hito = { ...h, id: idHito.get(h.id)!, negocios: h.negocios.length ? h.negocios.map(pref) : (negociosProyecto.length ? negociosProyecto : [nombre]) };
      if (h.depende) { const dep = h.depende.map(x => idHito.get(x)).filter((x): x is number => x !== undefined); if (dep.length) n.depende = dep; else delete n.depende; }
      hitos.push(n);
    }
    for (const a of d.avisos) { const k = prevAviso.get(p.clave + '\0' + a.id) ?? ++sigAviso; origenAviso.set(k, { clave: p.clave, id: a.id }); doc.avisos.push({ ...a, id: k } as Aviso); }
    // bitácora: las actividades que ya no existen reciben un número negativo para que el renglón conserve su nombre
    const fantasma = (id: number) => { const k = p.clave + '\0' + id; let v = fantasmas.get(k); if (v === undefined) { v = -(fantasmas.size + 1); fantasmas.set(k, v); } return v; };
    for (const e of d.bitacora) {
      const existe = e.act !== null && idAct.has(e.act);
      const e2: EntradaBit = { ...e, campos: e.campos.map(c => ({ ...c })), act: e.act === null ? null : existe ? idAct.get(e.act)! : fantasma(e.act), proyecto: nombre };
      if (e.act !== null && !existe && e.detalle.includes(' · ') && !['imagen', 'hito', 'aviso', 'movió'].includes(e.accion)) {
        const [neg, ...r] = e.detalle.split(' · ');
        e2.detalle = `${pref(neg === SIN_NEGOCIO ? '' : neg)} · ${r.join(' · ')}`;
      }
      bitacora.push(e2);
    }
    for (const x of d.notas) { const k = idAct.get(x.act); if (k !== undefined) doc.notas.push({ ...x, act: k }); }
    for (const x of d.imagenes) { const k = idAct.get(x.act); if (k !== undefined) doc.imagenes.push({ ...x, act: k }); }
    for (const [k, v] of Object.entries(d.coloresEtq)) if (!(k in doc.coloresEtq)) doc.coloresEtq[k] = v;
    for (const [k, v] of Object.entries(d.coloresNeg || {})) (doc.coloresNeg ||= {})[pref(k)] = v;
    if (d.meta.inicio && (!doc.meta.inicio || d.meta.inicio < doc.meta.inicio)) doc.meta.inicio = d.meta.inicio;
    if (d.meta.fin && (!doc.meta.fin || d.meta.fin > doc.meta.fin)) doc.meta.fin = d.meta.fin;
  }
  // dos proyectos con un hito del mismo nombre: en la vista combinada llevan el proyecto entre paréntesis (sólo para mostrar;
  // lo que se escribe sale siempre del documento real de cada proyecto)
  const claveNom = (n: string) => n.trim().toLocaleLowerCase('es');
  const dueños = new Map<string, Set<string>>();
  for (const h of hitos) { const k = claveNom(h.nombre), c = origenHito.get(h.id)!.clave; (dueños.get(k) ?? dueños.set(k, new Set()).get(k)!).add(c); }
  const nombreHitoReal = new Map<number, string>();
  for (const h of hitos) if (dueños.get(claveNom(h.nombre))!.size > 1) { nombreHitoReal.set(h.id, h.nombre); h.nombre = `${h.nombre} (${nombres.get(origenHito.get(h.id)!.clave) ?? ''})`; }
  // las entradas de todos los proyectos, de la más antigua a la más reciente (el orden entre proyectos no cambia el de cada uno)
  bitacora.sort((a, b) => a.fecha.localeCompare(b.fecha));
  doc.bitacora = bitacora;
  return { doc, origen, origenHito, origenAviso, fantasmas, nombres, nombreHitoReal };
}
