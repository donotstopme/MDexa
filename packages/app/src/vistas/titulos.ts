import { SIN_ETQ, SIN_HITO, SIN_NEGOCIO, SIN_PRI, SIN_RESP, type Bloque } from '@mdexa/core';
import { t } from '../estado/idioma';

const SIN = new Set([SIN_ETQ, SIN_HITO, SIN_NEGOCIO, SIN_PRI, SIN_RESP]);

/** Título de un grupo para mostrarlo: estados, prioridades, favoritas y «Sin …» se traducen; negocios, personas y etiquetas no */
export function tituloGrupo(b: Bloque): string {
  const i = b.info?.icono;
  return b.g === '__fav' || i === 'estado' || i === 'prioridad' || SIN.has(b.titulo) ? t(b.titulo) : b.titulo;
}
