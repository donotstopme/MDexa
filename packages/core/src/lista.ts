import { ESTADOS, PRIORIDADES, SIN_ETQ, SIN_HITO, SIN_NEGOCIO, SIN_PRI, SIN_RESP, SIN_TAM, TAMANOS } from './constantes';
import type { Actividad, Documento, Estado } from './tipos';
import { coincideBusqueda, palabras } from './buscador';
import { bloqueada, choqueFechas } from './dependencias';
import { canonEtqEn, colorEtq, etqs, tieneEtq } from './etiquetas';
import { conEstado } from './sesion';
import { conHito, hitosOrdenados, nombreHitoDe } from './hitos';
import { EST, cerrada, dias, hoy as hoyDe, medible, negocioDe, normaliza, unicos, vencida } from './utilidades';
import { tr } from './i18n';
import { proyectoDeNegocio } from './portafolio-nombres';
import { negocioSinProyecto, proyectoDe } from './proyectos';

/* ============ Filtros y orden ============ */

export type Agrupar = '' | 'negocio' | 'responsable' | 'prioridad' | 'estado' | 'etiqueta' | 'hito' | 'proyecto';
export interface Filtros {
  texto: string;
  neg: string[]; resp: string[]; est: string[]; tam: string[]; pri: string[]; etq: string[]; hito: string[];
  verBacklog: boolean;
}
export const filtrosVacios = (): Filtros => ({ texto: '', neg: [], resp: [], est: [], tam: [], pri: [], etq: [], hito: [], verBacklog: true });
export type ClaveOrden = 'negocio' | 'actividad' | 'prioridad' | 'tamano' | 'responsable' | 'inicio' | 'fin' | 'estado';
export interface Orden { k: ClaveOrden; asc: boolean }

const CLAVES_ORDEN: ClaveOrden[] = ['negocio', 'actividad', 'prioridad', 'tamano', 'responsable', 'inicio', 'fin', 'estado'];
export const ORDEN_INICIAL: readonly Orden[] = [{ k: 'inicio', asc: true }];
/** Texto para guardar el orden en el equipo: «prioridad,responsable-» (el guion final es descendente) */
export const textoOrden = (o: readonly Orden[]): string => o.map(x => x.k + (x.asc ? '' : '-')).join(',');
/** Lo contrario de `textoOrden`: ignora claves desconocidas o repetidas y, si no queda nada, vuelve al orden inicial */
export function leerOrden(texto: string | null | undefined): Orden[] {
  const vistos = new Set<string>(), r: Orden[] = [];
  for (const parte of String(texto ?? '').split(',')) {
    const asc = !parte.endsWith('-'), k = (asc ? parte : parte.slice(0, -1)).trim() as ClaveOrden;
    if (CLAVES_ORDEN.includes(k) && !vistos.has(k)) { vistos.add(k); r.push({ k, asc }); }
  }
  return r.length ? r : [...ORDEN_INICIAL];
}

/**
 * Orden de la lista con varios criterios (el primero manda; los siguientes desempatan).
 * Clic en un encabezado: ordena sólo por él (si ya era el único, invierte el sentido).
 * Mayús+clic: lo añade como criterio siguiente; si ya está, invierte su sentido, y si ya estaba descendente lo quita
 * (nunca deja la lista sin criterios).
 */
export function alternarOrden(actual: readonly Orden[], k: ClaveOrden, añadir: boolean): Orden[] {
  const i = actual.findIndex(o => o.k === k);
  if (!añadir) return [{ k, asc: actual.length === 1 && i === 0 ? !actual[0].asc : true }];
  if (i < 0) return [...actual, { k, asc: true }];
  if (!actual[i].asc && actual.length > 1) return actual.filter((_, j) => j !== i);
  return actual.map((o, j) => (j === i ? { ...o, asc: !o.asc } : o));
}

const ORDEN_TAM = Object.keys(TAMANOS), ORDEN_PRI = Object.keys(PRIORIDADES);

/** El backlog se oculta salvo que se pida explícitamente en el filtro de estado */
export const backlogOculto = (f: Filtros): boolean => !f.verBacklog && !f.est.includes('Backlog');

export interface ContextoFiltro { hoy?: string; conNovedades?: Set<number>; ignorarResp?: boolean }

/** Actividades que pasan los filtros, ordenadas. Las vacías de un campo van al final. */
export function filtrar(doc: Documento, f: Filtros, orden: Orden | readonly Orden[], ctx: ContextoFiltro = {}): Actividad[] {
  const h = ctx.hoy ?? hoyDe(), acts = doc.actividades, criterios = Array.isArray(orden) ? orden as readonly Orden[] : [orden as Orden];
  const pals = [...new Set(palabras(f.texto))];
  const notasPor = new Map<number, Documento['notas']>();
  if (pals.length) doc.notas.forEach(n => notasPor.set(n.act, [...(notasPor.get(n.act) ?? []), n]));
  const oculta = backlogOculto(f);
  const pasaEst = (a: Actividad) => !f.est.length || f.est.some(v =>
    v === 'Vencida' ? vencida(a, h) : v === 'Bloqueada' ? bloqueada(acts, a) : v === 'Recurrente' ? !!a.repite : v === 'Con novedades' ? !!ctx.conNovedades?.has(a.id) : EST(a) === v);
  const pasaEtq = (a: Actividad) => !f.etq.length || f.etq.some(v => (v === SIN_ETQ ? !etqs(a).length : tieneEtq(a, v)));
  // Un hito que ya no existe (se renombró o se borró) deja de filtrar
  const fHito = f.hito.filter(v => v === SIN_HITO || doc.hitos.some(x => x.nombre === v));
  const valor = (a: Actividad, k: ClaveOrden): string =>
    k === 'estado' ? String(ESTADOS.indexOf(EST(a))) : k === 'tamano' ? (a.tamano ? String(ORDEN_TAM.indexOf(a.tamano)) : '')
      : k === 'prioridad' ? (a.prioridad ? String(ORDEN_PRI.indexOf(a.prioridad)) : '') : k === 'negocio' ? negocioDe(a) : ((a as unknown as Record<string, string>)[k] || '');
  return acts
    .filter(a => (!pals.length || coincideBusqueda(a, pals, notasPor.get(a.id))) && (!f.neg.length || f.neg.includes(negocioDe(a)))
      && (ctx.ignorarResp || !f.resp.length || f.resp.includes(a.responsable || SIN_RESP)) && pasaEst(a)
      && (!f.tam.length || f.tam.includes(a.tamano || SIN_TAM)) && (!f.pri.length || f.pri.includes(a.prioridad || SIN_PRI)) && pasaEtq(a) && (!fHito.length || fHito.includes(nombreHitoDe(doc, a))) && !(oculta && EST(a) === 'Backlog'))
    .sort((a, b) => {
      for (const o of criterios) {
        const va = valor(a, o.k), vb = valor(b, o.k);
        if (!va !== !vb) return va ? -1 : 1; // lo vacío va al final, en cualquier sentido
        const c = String(va).localeCompare(String(vb), 'es') * (o.asc ? 1 : -1);
        if (c) return c;
      }
      return a.id - b.id;
    });
}

/* ============ Grupos ============ */

/** Claves de grupo: el negocio tal cual; los demás llevan prefijo ("responsable:Ana") */
export function gruposDe(a: Actividad, por: Agrupar, todas: Actividad[], hitos: Documento['hitos'] = []): string[] {
  if (por === 'hito') return ['hito:' + (hitos.some(h => h.id === a.hito) ? a.hito : '')];
  if (por === 'negocio') return [negocioDe(a)];
  if (por === 'proyecto') return ['proyecto:' + proyectoDeNegocio(a.negocio)];
  if (por === 'responsable') return ['responsable:' + (a.responsable || '')];
  if (por === 'prioridad') return ['prioridad:' + (a.prioridad || '')];
  if (por === 'estado') return ['estado:' + EST(a)];
  if (por === 'etiqueta') { const l = etqs(a); return l.length ? l.map(t => 'etiqueta:' + canonEtqEn(todas, t)) : ['etiqueta:']; }
  return [''];
}

export interface InfoGrupo { titulo: string; icono: 'tienda' | 'usuario' | 'prioridad' | 'estado' | 'etiqueta' | 'bandera' | 'portafolio'; orden: string; valor: string }
export function infoGrupo(g: string, por: Agrupar, hitos: Documento['hitos'] = []): InfoGrupo {
  if (por === 'negocio') return { titulo: g || SIN_NEGOCIO, icono: 'tienda', orden: g && g !== SIN_NEGOCIO ? '0' + g : '9', valor: g };
  const i = g.indexOf(':'), valor = i < 0 ? g : g.slice(i + 1);
  if (por === 'hito') {
    const orden = hitosOrdenados(hitos), n = orden.findIndex(h => String(h.id) === valor);
    return { titulo: n < 0 ? SIN_HITO : orden[n].nombre, icono: 'bandera', orden: n < 0 ? '9' : '0' + String(n).padStart(5, '0'), valor };
  }
  if (por === 'proyecto') return { titulo: valor || SIN_NEGOCIO, icono: 'portafolio', orden: valor ? '0' + normaliza(valor) : '9', valor };
  if (por === 'responsable') return { titulo: valor || SIN_RESP, icono: 'usuario', orden: valor ? '0' + valor : '9', valor };
  if (por === 'prioridad') return { titulo: valor || SIN_PRI, icono: 'prioridad', orden: String(valor ? ORDEN_PRI.indexOf(valor) : 9), valor };
  if (por === 'estado') return { titulo: valor, icono: 'estado', orden: String(ESTADOS.indexOf(valor as Estado)), valor };
  if (por === 'etiqueta') return { titulo: valor || SIN_ETQ, icono: 'etiqueta', orden: valor ? '0' + normaliza(valor) : '9', valor };
  return { titulo: g, icono: 'tienda', orden: g, valor: g };
}

export interface Bloque {
  g: string | null; titulo: string; info?: InfoGrupo; items: Actividad[];
  /** Agrupado por proyecto (Portafolio): sus negocios, en bloques de segundo nivel (clave `pneg:Proyecto › Negocio`); las `items` del proyecto son todas las suyas */
  sub?: Bloque[];
}
/** Los ids en el orden en que se ven (bloque por bloque, con los negocios dentro de cada proyecto): es el orden de la selección con Mayús+clic */
export function ordenDeBloques(bloques: Bloque[]): number[] {
  const vistos = new Set<number>(), out: number[] = [];
  for (const b of bloques) for (const a of b.sub ? b.sub.flatMap(x => x.items) : b.items) if (!vistos.has(a.id)) { vistos.add(a.id); out.push(a.id); }
  return out;
}
/** Clave del bloque de un negocio dentro de un proyecto */
export const claveSubNegocio = (negocio: string): string => 'pneg:' + negocio;
/** Bloques (grupos) que comparten la lista, el tablero y la línea de tiempo */
export function armarBloques(lista: Actividad[], por: Agrupar, todas: Actividad[], hitos: Documento['hitos'] = []): Bloque[] {
  if (!por) return [{ g: null, titulo: '', items: lista }];
  const grupos = new Map<string, Actividad[]>();
  lista.forEach(a => gruposDe(a, por, todas, hitos).forEach(k => grupos.set(k, [...(grupos.get(k) ?? []), a])));
  const bloques = [...grupos.keys()].map(g => ({ g, info: infoGrupo(g, por, hitos) }))
    .sort((a, b) => a.info.orden.localeCompare(b.info.orden, 'es'))
    .map(x => ({ g: x.g, titulo: x.info.titulo, info: x.info, items: grupos.get(x.g)! } as Bloque));
  if (por === 'proyecto') for (const b of bloques) b.sub = subNegocios(b.items);
  return bloques;
}

/** Los negocios de un proyecto como bloques de segundo nivel; sin ellos (todas las actividades sin negocio propio) no hay segundo nivel */
function subNegocios(items: Actividad[]): Bloque[] | undefined {
  const m = new Map<string, Actividad[]>();
  for (const a of items) m.set(a.negocio, [...(m.get(a.negocio) ?? []), a]);
  if (![...m.keys()].some(n => proyectoDe(n))) return undefined;
  return [...m].map(([n, l]) => ({ n, l, c: proyectoDe(n) ? negocioSinProyecto(n) : '' }))
    .sort((a, b) => (a.c ? 0 : 1) - (b.c ? 0 : 1) || a.c.localeCompare(b.c, 'es'))
    .map(x => ({ g: claveSubNegocio(x.n), titulo: x.c || SIN_NEGOCIO, info: { titulo: x.c || SIN_NEGOCIO, icono: 'tienda' as const, orden: '', valor: x.n }, items: x.l }));
}

/** "3 actividades · 1 terminada · 2 vencidas" */
export function metaGrupo(items: Actividad[], hoyStr: string = hoyDe()): { total: number; hechas: number; venc: number } {
  return { total: items.length, hechas: items.filter(a => EST(a) === 'Terminado').length, venc: items.filter(a => vencida(a, hoyStr)).length };
}

/* ============ Panel de negocios ============ */

export interface StatsNegocio { negocio: string; total: number; act: number; t: number; venc: number; pct: number; visibles: number }
export function statsNegocios(doc: Documento, visibles: Actividad[], hoyStr: string = hoyDe()): StatsNegocio[] {
  const negs = unicos(doc.actividades.map(negocioDe)).sort((a, b) => (a === SIN_NEGOCIO ? 1 : b === SIN_NEGOCIO ? -1 : a.localeCompare(b, 'es')));
  const vis = new Map<string, number>();
  visibles.forEach(a => vis.set(negocioDe(a), (vis.get(negocioDe(a)) || 0) + 1));
  return negs.map(n => {
    const l = doc.actividades.filter(a => negocioDe(a) === n), act = l.filter(medible), t = l.filter(a => EST(a) === 'Terminado').length;
    return { negocio: n, total: l.length, act: act.length, t, venc: l.filter(a => vencida(a, hoyStr)).length, pct: act.length ? Math.round(t * 100 / act.length) : 0, visibles: vis.get(n) || 0 };
  });
}

/* ============ Meta del proyecto: avance y ritmo ============ */

export interface AnalisisMeta {
  total: number; medibles: number; terminadas: number; pctAv: number; sinContar: number;
  tiempo: { totalD: number; trans: number; pct: number; terminada: boolean; iniciada: boolean } | null;
  ritmo: { txt: string; cls: 'es-verde' | 'es-rojo' | 'es-amar' | 'es-gris'; det: string } | null;
  cuenta: Record<string, number>; vencidas: number; conRetraso: number;
}
export function analizarMeta(doc: Documento, hoyStr: string = hoyDe()): AnalisisMeta {
  const acts = doc.actividades, meta = doc.meta, medibles = acts.filter(medible), comp = acts.filter(a => EST(a) === 'Terminado');
  const pctAv = medibles.length ? Math.round(comp.length * 100 / medibles.length) : 0;
  let tiempo: AnalisisMeta['tiempo'] = null;
  if (meta.inicio && meta.fin) {
    const totalD = dias(meta.inicio, meta.fin) + 1, trans = Math.min(Math.max(dias(meta.inicio, hoyStr) + 1, 0), totalD);
    tiempo = { totalD, trans, pct: Math.round(trans * 100 / totalD), terminada: hoyStr > meta.fin, iniciada: hoyStr >= meta.inicio };
  }
  let ritmo: AnalisisMeta['ritmo'] = null;
  const pl = (n: number) => tr('{n} {n|día|días}', { n });
  if (tiempo && medibles.length) {
    if (tiempo.terminada) ritmo = pctAv === 100 ? { txt: tr('Meta cumplida'), cls: 'es-verde', det: tr('Todas las actividades se terminaron.') }
      : { txt: tr('Meta vencida'), cls: 'es-rojo', det: tr('La meta terminó hace {d} con {p}% terminado.', { d: pl(dias(meta.fin, hoyStr)), p: pctAv }) };
    else if (!tiempo.iniciada) ritmo = { txt: tr('Aún no inicia'), cls: 'es-gris', det: tr('Inicia en {d}.', { d: pl(dias(hoyStr, meta.inicio)) }) };
    else {
      const d = pctAv - tiempo.pct;
      ritmo = d >= 0 ? { txt: tr('Al día'), cls: 'es-verde', det: tr('Avance ({a}%) igual o mayor al tiempo transcurrido ({t}%).', { a: pctAv, t: tiempo.pct }) }
        : d >= -15 ? { txt: tr('Ligeramente atrasado'), cls: 'es-amar', det: tr('Avance {a}% contra {t}% del tiempo.', { a: pctAv, t: tiempo.pct }) }
          : { txt: tr('Atrasado'), cls: 'es-rojo', det: tr('Avance {a}% contra {t}% del tiempo.', { a: pctAv, t: tiempo.pct }) };
    }
  }
  const cuenta = Object.fromEntries(ESTADOS.map(e => [e, acts.filter(a => EST(a) === e).length]));
  return {
    total: acts.length, medibles: medibles.length, terminadas: comp.length, pctAv, sinContar: acts.length - medibles.length, tiempo, ritmo, cuenta,
    vencidas: acts.filter(a => !cerrada(a) && vencida(a, hoyStr)).length,
    conRetraso: comp.filter(a => a.fin && a.terminada && a.terminada > a.fin).length,
  };
}

/** Actividades que empiezan antes de que termine la que esperan (para avisos) */
export const conChoque = (doc: Documento): Actividad[] => doc.actividades.filter(a => choqueFechas(doc.actividades, a).length);

/* ============ Soltar una tarjeta en otro carril/columna (Tablero) ============ */

/** Campo y valor que representa la clave de un grupo ('' o '__fav' = ninguno) */
export function valorDeGrupo(g: string | null, por: Agrupar): { campo: string; valor: string } | null {
  if (!g || g === '__fav' || !por) return null;
  if (por === 'negocio') return { campo: 'negocio', valor: g === SIN_NEGOCIO ? '' : g };
  const i = g.indexOf(':');
  return i < 0 ? null : { campo: g.slice(0, i), valor: g.slice(i + 1) };
}

/**
 * Efecto de soltar una tarjeta en la columna `estado` del carril `g`: cambia el estado y, según cómo se agrupe,
 * el negocio, el responsable o la prioridad. Devuelve la actividad nueva y una descripción de los cambios.
 */
export function aplicarSoltar(a: Actividad, estado: Estado, g: string | null, por: Agrupar, ahora: Date = new Date(), hitos: Documento['hitos'] = []): { a: Actividad; cambios: string[]; rechazo?: string } {
  let x = a; const cambios: string[] = [];
  if (EST(a) !== estado) { x = conEstado(x, estado, undefined, ahora); cambios.push(estado); }
  const v = valorDeGrupo(g, por);
  if (v?.campo === 'negocio' && v.valor && v.valor !== negocioDe(a)) { x = { ...x, negocio: v.valor }; cambios.push(tr('negocio {v}', { v: v.valor })); }
  else if (v?.campo === 'responsable' && v.valor !== (a.responsable || '')) { x = { ...x, responsable: v.valor }; cambios.push(v.valor ? tr('responsable {v}', { v: v.valor }) : tr('sin responsable')); }
  else if (v?.campo === 'prioridad' && v.valor !== (a.prioridad || '')) { x = { ...x, prioridad: v.valor as Actividad['prioridad'] }; cambios.push(v.valor ? tr('prioridad {v}', { v: v.valor }) : tr('sin prioridad')); }
  else if (v?.campo === 'proyecto' && v.valor !== proyectoDeNegocio(a.negocio)) return { a, cambios: [], rechazo: tr('Para pasar una actividad a otro proyecto usa «Mover a proyecto…».') };   // se rechaza todo: tampoco cambia el estado
  else if (v?.campo === 'hito' && (+v.valor || 0) !== (a.hito || 0)) {
    const y = conHito({ hitos }, x, +v.valor || 0), h = hitos.find(z => z.id === +v.valor);
    if (!y) return { a: x, cambios, rechazo: tr('El hito «{h}» es de {n}', { h: h?.nombre ?? '', n: h?.negocios.join(', ') ?? '' }) };
    x = y; cambios.push(h ? tr('hito {h}', { h: h.nombre }) : tr('sin hito'));
  }
  return { a: x, cambios };
}
