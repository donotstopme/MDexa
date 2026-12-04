import { createContext, useContext } from 'react';
import { PALETA_PROYECTOS, colorProyecto, partesNegocio, type Actividad, type ColorEtiqueta } from '@mdexa/core';
import { t } from './idioma';

/** Colores de los proyectos del Portafolio abierto (nombre → índice de la paleta); null fuera del Portafolio: ahí nada cambia */
const Ctx = createContext<ReadonlyMap<string, number> | null>(null);
export const ProveedorProyectos = Ctx.Provider;
export const useProyectos = () => useContext(Ctx);

/** Clase que da el color (`--pf`, `--pf-fg`, `--pf-bg`) a un proyecto */
export const claseColor = (colores: ReadonlyMap<string, number> | null, proyecto: string): string =>
  `pfc${(colores?.get(proyecto) ?? colorProyecto(proyecto)) % PALETA_PROYECTOS.length}`;

/** Punto con el color del proyecto */
export function PuntoProyecto({ proyecto, titulo = true }: { proyecto: string; titulo?: boolean }) {
  const c = useProyectos();
  return <i className={`pf-pt ${claseColor(c, proyecto)}`} title={titulo ? proyecto : undefined} />;
}

/** Etiqueta con el nombre del proyecto y su color (sólo en el Portafolio) */
export function EtqProyecto({ proyecto, corta = false }: { proyecto: string; corta?: boolean }) {
  const c = useProyectos();
  if (!c) return null;
  return <span className={`pf-etq ${claseColor(c, proyecto)}${corta ? ' corta' : ''}`} title={t('Proyecto: {p}', { p: proyecto })}><i className="pf-pt" />{proyecto}</span>;
}

/** El negocio de una actividad para mostrarlo: en el Portafolio, la etiqueta del proyecto y el negocio sin «Proyecto ›»; fuera, el negocio tal cual (`vacio`: lo que se muestra si no hay negocio propio) */
export function NegocioTag({ negocio, clase = 'tag', etiqueta = true, texto = true, vacio, color }: { negocio: string; /** Color elegido para el negocio (`colorNegocio`); sin él, el tag se ve como siempre */ color?: ColorEtiqueta | null; clase?: string; etiqueta?: boolean; /** Mostrar también el negocio propio (false: sólo la etiqueta del proyecto) */ texto?: boolean; vacio?: string }) {
  const c = useProyectos(), cl = color ? `${clase} tag-col etq-${color}` : clase;
  if (!c) return negocio && texto ? <span className={cl}>{negocio}</span> : null;
  const p = partesNegocio(negocio);
  return <>{etiqueta && <EtqProyecto proyecto={p.proyecto} />}{texto && (p.negocio || vacio) && <span className={cl}>{p.negocio || vacio}</span>}</>;
}

/** Texto del negocio sin repetir el proyecto cuando éste ya se ve en una etiqueta (para títulos y descripciones) */
export function useNegocioTexto(): (a: Pick<Actividad, 'negocio'>) => string {
  const c = useProyectos();
  return a => (c ? partesNegocio(a.negocio).negocio : a.negocio);
}
