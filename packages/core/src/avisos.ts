import type { Aviso, Documento } from './tipos';
import { hashTxt } from './novedades';
import { hoy as hoyDe, normaliza, unicos } from './utilidades';
import { tr } from './i18n';

/*
 * Avisos: notas globales del equipo (vacaciones, guardias, recordatorios…) con categoría libre,
 * fechas opcionales «desde» y «hasta», @menciones y una marca de «hecho».
 * Las categorías no se administran: nacen al escribirlas y desaparecen cuando se queda sin avisos.
 */

export type EstadoAviso = 'vigente' | 'vencido' | 'hecho';

/** «hecho» lo marca una persona; «vencido» es automático: su fecha «hasta» ya pasó */
export const estadoAviso = (a: Pick<Aviso, 'hecha' | 'hasta'>, hoyStr: string = hoyDe()): EstadoAviso =>
  a.hecha ? 'hecho' : a.hasta && a.hasta < hoyStr ? 'vencido' : 'vigente';

export const siguienteIdAviso = (d: Pick<Documento, 'avisos'>): number => Math.max(0, ...d.avisos.map(a => a.id)) + 1;

/** Lo que cambia en un aviso, para saber si ya lo viste (editarlo lo vuelve a marcar como nuevo) */
export const firmaAviso = (a: Aviso): string => `${a.id}|${hashTxt([a.categoria, a.desde, a.hasta, a.hecha ? 1 : 0, a.texto].join('\u0001'))}`;

export interface CategoriaAviso { nombre: string; vigentes: number; total: number }
/** Categorías en uso; `vigentes` cuenta los que no están hechos ni vencidos */
export function categoriasAvisos(avisos: Aviso[], hoyStr: string = hoyDe()): CategoriaAviso[] {
  return unicos(avisos.map(a => a.categoria)).sort((a, b) => a.localeCompare(b, 'es'))
    .map(nombre => { const l = avisos.filter(a => a.categoria === nombre); return { nombre, vigentes: l.filter(a => estadoAviso(a, hoyStr) === 'vigente').length, total: l.length }; });
}

export interface GrupoAvisos { categoria: string; avisos: Aviso[] }
/**
 * Avisos por categoría. Primero los vigentes (por fecha de inicio; los que no tienen fecha, al final y los más recientes primero)
 * y, si se piden, los hechos y vencidos.
 */
export function agruparAvisos(avisos: Aviso[], o: { categoria?: string; conCerrados?: boolean } = {}, hoyStr: string = hoyDe()): GrupoAvisos[] {
  const orden = (a: Aviso, b: Aviso) => (a.desde || a.hasta || '9999').localeCompare(b.desde || b.hasta || '9999') || b.fecha.localeCompare(a.fecha);
  const peso = (a: Aviso) => (estadoAviso(a, hoyStr) === 'vigente' ? 0 : 1);
  return categoriasAvisos(avisos, hoyStr).filter(c => !o.categoria || c.nombre === o.categoria).map(c => ({
    categoria: c.nombre,
    avisos: avisos.filter(a => a.categoria === c.nombre && (o.conCerrados || estadoAviso(a, hoyStr) === 'vigente')).sort((a, b) => peso(a) - peso(b) || orden(a, b)),
  })).filter(g => g.avisos.length);
}

export interface DatosAviso { id?: number; categoria: string; texto: string; desde: string; hasta: string }
export type ResultadoAviso = { error: string } | { doc: Documento; id: number };

const limpiaCategoria = (s: string) => s.replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
const resumen = (t: string) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > 60 ? s.slice(0, 60) + '…' : s; };
const anotar = (d: Documento, usuario: string, detalle: string, ahora: Date): Documento['bitacora'] =>
  [...d.bitacora, { fecha: ahora.toISOString(), autor: usuario || 'Sin nombre', act: null, accion: 'aviso', campos: [], detalle }];

/** Crea o modifica un aviso. Si la categoría ya existe (sin importar mayúsculas ni acentos) se usa su nombre. */
export function guardarAviso(d: Documento, datos: DatosAviso, usuario: string, ahora: Date = new Date()): ResultadoAviso {
  const texto = datos.texto.trim(), cat = limpiaCategoria(datos.categoria);
  if (!cat) return { error: tr('Escribe la categoría, por ejemplo Vacaciones o Guardias.') };
  if (!texto) return { error: tr('Escribe el aviso.') };
  if (datos.desde && datos.hasta && datos.hasta < datos.desde) return { error: tr('La fecha «hasta» no puede ser anterior a «desde».') };
  const categoria = d.avisos.find(a => normaliza(a.categoria) === normaliza(cat))?.categoria ?? cat;
  const previo = datos.id ? d.avisos.find(a => a.id === datos.id) : undefined;
  if (datos.id && !previo) return { error: tr('Ese aviso ya no existe.') };
  if (previo) {
    const nuevo: Aviso = { ...previo, categoria, texto, desde: datos.desde || '', hasta: datos.hasta || '' };
    if (firmaAviso(nuevo) === firmaAviso(previo)) return { doc: d, id: previo.id };
    return { doc: { ...d, avisos: d.avisos.map(a => (a.id === previo.id ? nuevo : a)), bitacora: anotar(d, usuario, `Editó aviso «${categoria}»: ${resumen(texto)}`, ahora) }, id: previo.id };
  }
  const id = siguienteIdAviso(d);
  const nuevo: Aviso = { id, categoria, texto, desde: datos.desde || '', hasta: datos.hasta || '', autor: usuario || 'Sin nombre', fecha: ahora.toISOString(), hecha: false };
  return { doc: { ...d, avisos: [...d.avisos, nuevo], bitacora: anotar(d, usuario, `Creó aviso «${categoria}»: ${resumen(texto)}`, ahora) }, id };
}

/** Marca o desmarca un aviso como hecho */
export function marcarAviso(d: Documento, id: number, hecha: boolean, usuario: string, ahora: Date = new Date()): Documento {
  const a = d.avisos.find(x => x.id === id);
  if (!a || a.hecha === hecha) return d;
  return { ...d, avisos: d.avisos.map(x => (x.id === id ? { ...x, hecha } : x)), bitacora: anotar(d, usuario, `${hecha ? 'Marcó como hecho' : 'Reabrió'} el aviso «${a.categoria}»: ${resumen(a.texto)}`, ahora) };
}

export function borrarAviso(d: Documento, id: number, usuario: string, ahora: Date = new Date()): Documento {
  const a = d.avisos.find(x => x.id === id);
  if (!a) return d;
  return { ...d, avisos: d.avisos.filter(x => x.id !== id), bitacora: anotar(d, usuario, `Eliminó aviso «${a.categoria}»: ${resumen(a.texto)}`, ahora) };
}

/** Las fechas de un aviso en una frase corta: «15 dic – 19 dic», «desde 15 dic», «hasta 19 dic» */
export function textoFechasAviso(a: Pick<Aviso, 'desde' | 'hasta'>, fmt: (f: string) => string): string {
  return a.desde && a.hasta ? (a.desde === a.hasta ? fmt(a.desde) : `${fmt(a.desde)} – ${fmt(a.hasta)}`) : a.desde ? tr('desde {f}', { f: fmt(a.desde) }) : a.hasta ? tr('hasta {f}', { f: fmt(a.hasta) }) : '';
}

const TONOS_CATEGORIA = [215, 265, 330, 8, 28, 45, 95, 150, 175, 195];
/** Tono (0–359) con el que se pinta una categoría de avisos; es el mismo siempre para el mismo nombre */
export function tonoCategoria(nombre: string): number {
  let h = 0; for (const ch of nombre.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONOS_CATEGORIA[h % TONOS_CATEGORIA.length];
}
