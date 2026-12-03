import type { DatosAvance, UnidadAvance } from '@mdexa/core';
import { t, useIdioma } from '../../estado/idioma';
import { claseColor, useProyectos } from '../../estado/proyectos';
import { Ico } from '../../original/iconos';
import { BloqueAvance, GraficaAvance, ResumenAvance } from '../GraficaAvance';

export interface AvanceProyecto { ref: string; nombre: string; d: DatosAvance | null }

/**
 * Gráfica de avance (burn-up) del Portafolio: la de todos los proyectos juntos (con la meta que abarca a todos) y, debajo, una por
 * proyecto con su color. Plegable; usa los mismos cálculos (`datosAvance`) y la misma unidad (actividades u horas) que la tarjeta de meta.
 */
export function PanelAvance({ combinado, proyectos, unidad, onUnidad, abierto, onAbierto }: {
  combinado: DatosAvance | null; proyectos: AvanceProyecto[]; unidad: UnidadAvance; onUnidad(u: UnidadAvance): void; abierto: boolean; onAbierto(v: boolean): void;
}) {
  useIdioma();
  const colores = useProyectos();
  return (
    <section className="pf-avance" aria-label={t('Avance del portafolio')}>
      <details open={abierto} onToggle={e => onAbierto((e.currentTarget as HTMLDetailsElement).open)}>
        <summary><Ico n="grafica" t={15} /> <b>{t('Gráfica de avance')}</b> <span className="nd">{t('todos los proyectos juntos y cada uno por separado')}</span></summary>
        {abierto && (
          <>
            <h3 className="pf-avance-tit">{t('Todos los proyectos')}</h3>
            <BloqueAvance d={combinado} unidad={unidad} onUnidad={onUnidad} />
            <div className="pf-avance-proy">
              {proyectos.map(p => (
                <article key={p.ref} className={`pf-avance-it pf-c ${colores ? claseColor(colores, p.nombre) : ''}`} data-ref={p.ref}>
                  <h4><i className="pf-pt" />{p.nombre}</h4>
                  {p.d && p.d.total > 0
                    ? <><p className="av-res"><ResumenAvance d={p.d} /></p><GraficaAvance d={p.d} compacta /></>
                    : <p className="nd">{p.d ? t('Sin actividades que cuenten todavía.') : t('Define la meta (inicio y fin) para ver la gráfica de avance.')}</p>}
                </article>))}
            </div>
          </>)}
      </details>
    </section>
  );
}
