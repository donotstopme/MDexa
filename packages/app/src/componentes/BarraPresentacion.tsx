import { VISTAS, type Vista } from '../estado/ui';
import { t, useIdioma } from '../estado/idioma';

/** Barra del modo presentación (para la junta semanal): avance, vistas, negocio y tamaño de letra */
export function BarraPresentacion({ proyecto, fecha, pct, ritmo, vencidas, vista, onVista, negocio, onNegocio, onZoom, onSalir, resumen, etiquetaNeg }: {
  proyecto: string; fecha: string; pct: number; ritmo?: string; vencidas: number; vista: Vista; onVista(v: Vista): void; negocio: string; onNegocio(d: number): void; onZoom(d: number): void; onSalir(): void;
  /** Portafolio: el Resumen es una pantalla más de la presentación (y cuando está activo no se puede pasar de proyecto) */
  resumen?: { activo: boolean; onResumen(): void };
  /** Portafolio: lo que se cicla con ‹ › son los proyectos, no los negocios */
  etiquetaNeg?: { anterior: string; siguiente: string; pista: string };
}) {
  useIdioma();
  const vistas = (['lista', 'gantt', 'kanban', 'cal', 'carga'] as Vista[]);
  return (
    <div className="pres-barra" id="presBarra">
      <div className="pres-tit"><b>{proyecto}</b><span>{fecha}</span></div>
      <div className="pres-av"><span><b>{pct}%</b> {t('terminado')}</span><span className="pres-bar"><i style={{ width: `${pct}%` }} /></span>
        {ritmo && <span className="pres-ritmo">{ritmo}</span>}{vencidas > 0 && <span className="pres-venc">{t('{n} {n|vencida|vencidas}', { n: vencidas })}</span>}</div>
      <div className="seg pres-vistas">{resumen && <button className={resumen.activo ? 'on' : ''} onClick={resumen.onResumen}>{t('Resumen')}</button>}{vistas.map(v => <button key={v} className={v === vista && !resumen?.activo ? 'on' : ''} onClick={() => onVista(v)}>{t(VISTAS[v])}</button>)}</div>
      <div className="pres-neg" title={resumen?.activo ? etiquetaNeg?.pista : undefined}><button title={resumen?.activo ? etiquetaNeg?.pista : etiquetaNeg?.anterior ?? t('Negocio anterior (←)')} aria-label={etiquetaNeg ? etiquetaNeg.anterior : t('Negocio anterior')} disabled={resumen?.activo || undefined} onClick={() => onNegocio(-1)}>‹</button><span>{negocio}</span><button title={resumen?.activo ? etiquetaNeg?.pista : etiquetaNeg?.siguiente ?? t('Negocio siguiente (→)')} aria-label={etiquetaNeg ? etiquetaNeg.siguiente : t('Negocio siguiente')} disabled={resumen?.activo || undefined} onClick={() => onNegocio(1)}>›</button></div>
      <div className="pres-zoom"><button title={t('Letra más chica')} aria-label={t('Letra más chica')} onClick={() => onZoom(-0.1)}>A−</button><button title={t('Letra más grande')} aria-label={t('Letra más grande')} onClick={() => onZoom(0.1)}>A+</button></div>
      <button className="pres-salir" title={t('Salir del modo presentación (Esc)')} onClick={onSalir}>{t('Salir')}</button>
    </div>
  );
}
