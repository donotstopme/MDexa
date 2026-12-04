import { abrevNeg, agruparPorProyecto, colorNegocio, partesNegocio, type Documento, type StatsNegocio } from '@mdexa/core';
import { Ico, Estrella } from '../original/iconos';
import { t } from '../estado/idioma';
import { claseColor, useProyectos } from '../estado/proyectos';

export interface Props {
  stats: StatsNegocio[]; total: number; compacto: boolean; onCompacto(c: boolean): void;
  /** Negocio resaltado (el único filtrado, o el último elegido) */
  activo: string; filtra: boolean; onElegir(g: string): void;
  favs: { n: number; visible: boolean } | null;
  /** Colores elegidos para los negocios (`Documento.coloresNeg`) */
  coloresNeg?: Documento['coloresNeg'];
  /** Abre la ventana de negocios (nombre y color) */
  onAdministrar?(): void;
}

/** Panel de negocios de la izquierda: avance por negocio; clic filtra o salta al grupo */
export function PanelNegocios({ stats, total, compacto, onCompacto, activo, filtra, onElegir, favs, coloresNeg, onAdministrar }: Props) {
  const colores = useProyectos();
  const item = (g: string, nombre: string, icono: React.ReactNode, s: StatsNegocio | null, vis: boolean, titulo: string, corto: React.ReactNode) => (
    <button key={g || '(todos)'} className={`nav-neg ${colores && g && g !== '__fav' ? `pf-n ${claseColor(colores, partesNegocio(g).proyecto)} ` : ''}${vis ? '' : 'apagado'} ${activo === g ? 'activo' : ''}${g && colorNegocio(g, coloresNeg) ? ` neg-nav etq-${colorNegocio(g, coloresNeg)}` : ''}`} title={titulo} onClick={() => onElegir(g)}>
      <span className="nn-ico">{icono}</span>
      <span className="nn-abbr">{corto}{s && s.venc > 0 && <span className="pv">{s.venc}</span>}</span>
      {s && <span className="nn-mini"><i style={{ width: `${s.pct}%` }} /></span>}
      <span className="nn-txt"><span className="nn-nom">{nombre}</span>{s && <span className="nn-bar"><i style={{ width: `${s.pct}%` }} /></span>}</span>
      <span className="nn-num">{s ? `${s.t}/${s.act}` : total}{s && s.venc > 0 && <b title={t('Vencidas')}>● {s.venc}</b>}</span>
    </button>
  );
  return (
    <aside className="card lateral" id="lateral">
      <div className="lat-tit"><Ico n="tienda" /><span className="lt-txt">{t('Negocios')}</span><span className="nd">{stats.length}</span>
        {onAdministrar && <button className="lat-toggle lat-adm" title={t('Administrar negocios')} aria-label={t('Administrar negocios')} onClick={onAdministrar}><Ico n="lapiz" /></button>}
        <button className="lat-toggle" title={compacto ? t('Expandir el panel') : t('Compactar el panel')} aria-label={compacto ? t('Expandir el panel') : t('Compactar el panel')} onClick={() => onCompacto(!compacto)}><Ico n={compacto ? 'der' : 'izq'} /></button></div>
      <div className="lat-nota">{filtra ? t('Clic para filtrar por negocio') : t('Clic para ir al negocio')}</div>
      {item('', t('Todos los negocios'), <Ico n="lista" />, null, true, filtra ? t('Ver todos los negocios') : t('Ir al inicio de la lista'), <Ico n="lista" t={18} />)}
      {favs && item('__fav', t('Mis favoritas'), <span className="estrella on" style={{ padding: 0 }}><Estrella relleno /></span>, null, favs.visible, t('Tus actividades favoritas'), <span className="estrella on" style={{ padding: 0 }}><Estrella relleno /></span>)}
      <div className="nav-sep" />
      {colores ? agruparPorProyecto(stats).map(gr => (
        <div key={gr.proyecto} className="nav-grupo">
          <div className={`nav-proy ${claseColor(colores, gr.proyecto)}`} title={gr.proyecto}><i className="pf-pt" /><span className="np-nom">{gr.proyecto}</span><span className="np-n">{gr.items.reduce((n, x) => n + x.total, 0)}</span></div>
          {gr.items.map(s => { const pn = partesNegocio(s.negocio), corto = pn.negocio || t('Sin negocio'); return item(s.negocio, corto, <Ico n="tienda" />, s, s.visibles > 0,
            `${gr.proyecto} › ${corto}: ` + t('{t} de {a} terminadas', { t: s.t, a: s.act }) + (s.venc ? t(', {v} {v|vencida|vencidas}', { v: s.venc }) : '') + (s.visibles ? '' : t(' · oculto por los filtros')), abrevNeg(pn.negocio || pn.proyecto)); })}
        </div>))
        : stats.map(s => item(s.negocio, s.negocio, <Ico n="tienda" />, s, s.visibles > 0,
          t('{n}: {t} de {a} terminadas', { n: s.negocio, t: s.t, a: s.act }) + (s.venc ? t(', {v} {v|vencida|vencidas}', { v: s.venc }) : '') + (s.visibles ? '' : t(' · oculto por los filtros')), abrevNeg(s.negocio)))}
    </aside>
  );
}
