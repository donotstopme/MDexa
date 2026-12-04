import { useState } from 'react';
import type { Portafolio } from '../../almacenamiento/portafolios';
import type { InfoCompartido } from '../../estado/portafolio';
import { t, useIdioma } from '../../estado/idioma';
import { Ico } from '../../original/iconos';
import { regional } from '../../original/piezas';
import { Dialogo } from '../Dialogo';

/** Pide el nombre de un portafolio nuevo o el nuevo nombre de uno existente (window.prompt no existe en Electron) */
export function DialogoNombrePortafolio({ inicial, onListo, onCerrar }: { inicial: string; onListo(nombre: string): void; onCerrar(): void }) {
  useIdioma();
  const [v, setV] = useState(inicial);
  return (
    <Dialogo onCerrar={onCerrar}>
      <form noValidate onSubmit={e => { e.preventDefault(); if (v.trim()) { onListo(v.trim()); onCerrar(); } }}>
        <h2><Ico n="portafolio" t={20} /> {inicial ? t('Renombrar portafolio') : t('Nuevo portafolio')}</h2>
        <p>{t('Un portafolio es una lista de proyectos (archivos .md o carpetas) para verlos juntos. Se guarda en esta computadora.')}</p>
        <div className="grid"><label className="todo">{t('Nombre del portafolio')}<input autoFocus value={v} placeholder={t('Por ejemplo: Proyectos 2026')} onChange={e => setV(e.target.value)} /></label></div>
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}>{t('Cancelar')}</button><button type="submit" className="prim" disabled={!v.trim()}><Ico n="check" /> {t('Guardar')}</button></div></div>
      </form>
    </Dialogo>
  );
}

export interface PropsBarra {
  portafolios: Portafolio[]; activoId: string; cargando: boolean; ultimaLectura: number | null; disponible: boolean;
  onElegir(id: string): void; onNuevo(): void; onRenombrar(): void; onEliminar(): void;
  onArchivos(): void; onCarpeta(): void; onRefrescar(): void;
  /** Compartir (importar y exportar), crear un proyecto nuevo */
  onImportar(): void; onExportar(): void; onNuevoProyecto(): void; puedeCrear: boolean;
  /** Portafolio compartido (definición viva en la carpeta del equipo): publicar, abrir, desvincular; `info` sólo si el activo es compartido */
  puedeCompartir?: boolean; info?: InfoCompartido | null;
  onPublicar?(): void; onAbrirCompartido?(): void; onDesvincular?(): void; onReconfirmarCompartido?(): void;
}

export function BarraPortafolio(p: PropsBarra) {
  useIdioma();
  const hay = p.portafolios.length > 0;
  return (
    <div className="pf-barra">
      <div className="pf-sel">
        <Ico n="portafolio" t={16} />
        {hay
          ? <select aria-label={t('Portafolio')} value={p.activoId} onChange={e => p.onElegir(e.target.value)}>{p.portafolios.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
          : <span className="nd">{t('Sin portafolios todavía')}</span>}
        <button type="button" className="ico-btn" title={t('Nuevo portafolio')} aria-label={t('Nuevo portafolio')} onClick={p.onNuevo}><Ico n="mas" t={15} /></button>
        {hay && <button type="button" className="ico-btn" title={t('Renombrar portafolio')} aria-label={t('Renombrar portafolio')} onClick={p.onRenombrar}><Ico n="lapiz" t={15} /></button>}
        <button type="button" className="ico-btn" title={t('Importar portafolio')} aria-label={t('Importar portafolio')} onClick={p.onImportar}><Ico n="subir" t={15} /></button>
        {hay && <button type="button" className="ico-btn" title={t('Exportar portafolio')} aria-label={t('Exportar portafolio')} onClick={p.onExportar}><Ico n="descargar" t={15} /></button>}
        {p.puedeCompartir && <button type="button" className="ico-btn" title={t('Abrir portafolio compartido…')} aria-label={t('Abrir portafolio compartido…')} onClick={p.onAbrirCompartido}><Ico n="cadena" t={15} /></button>}
        {p.puedeCompartir && hay && !p.info && <button type="button" className="ico-btn" title={t('Publicar en carpeta compartida…')} aria-label={t('Publicar en carpeta compartida…')} onClick={p.onPublicar}><Ico n="carpeta" t={15} /></button>}
        {hay && <button type="button" className="ico-btn peligro" title={t('Eliminar portafolio')} aria-label={t('Eliminar portafolio')} onClick={p.onEliminar}><Ico n="basura" t={15} /></button>}
      </div>
      {p.info && (
        <div className="pf-comp" data-estado={p.info.estado}>
          <span className="pf-comp-ins" title={t('Es un portafolio compartido: el equipo lo mantiene en una carpeta compartida y se actualiza solo.')}><Ico n="cadena" t={13} /> {t('Compartido')}</span>
          <button type="button" title={t('Deja de seguir la definición compartida: queda como portafolio sólo de este equipo, tal como está ahora.')} onClick={p.onDesvincular}>{t('Desvincular')}</button>
        </div>
      )}
      <div className="pf-acc">
        <button type="button" disabled={!p.disponible} onClick={p.onArchivos}><Ico n="archivo" /> {t('Agregar archivos')}</button>
        <button type="button" disabled={!p.disponible} onClick={p.onCarpeta}><Ico n="carpeta" /> {t('Agregar carpeta')}</button>
        <button type="button" disabled={!p.disponible || !p.puedeCrear} onClick={p.onNuevoProyecto} title={t('Crea un archivo .md nuevo y lo suma al portafolio')}><Ico n="mas" /> {t('Nuevo proyecto')}</button>
        <button type="button" disabled={!hay || p.cargando} onClick={p.onRefrescar}><Ico n="refrescar" /> {t('Refrescar')}</button>
        {p.ultimaLectura !== null && <span className="nd pf-hora" title={t('Última lectura de los archivos')}>{p.cargando ? t('Leyendo…') : t('Leído {h}', { h: new Date(p.ultimaLectura).toLocaleTimeString(regional(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) })}</span>}
      </div>
      {p.info && (p.info.estado !== 'ok' || p.info.soloLectura) && (
        <div className="pf-aviso pf-comp-aviso" role="status">
          <Ico n="alerta" t={15} />
          <span>{p.info.estado !== 'ok' ? p.info.aviso : t('Sólo lectura: no tienes permiso para escribir en la carpeta compartida. Puedes ver el portafolio, pero no cambiarlo.')}</span>
          {p.info.estado === 'permiso' && <button type="button" onClick={p.onReconfirmarCompartido}>{t('Confirmar acceso')}</button>}
        </div>
      )}
    </div>
  );
}

/** Portafolio sin proyectos todavía: explica qué es y ofrece los dos botones */
export function VacioPortafolio({ disponible, onArchivos, onCarpeta, onNuevoProyecto, onImportar, onAbrirCompartido }: { disponible: boolean; onArchivos(): void; onCarpeta(): void; onNuevoProyecto(): void; onImportar(): void; onAbrirCompartido?(): void }) {
  useIdioma();
  return (
    <div className="vacio pf-vacio">
      <Ico n="portafolio" t={34} />
      <h2>{t('Tus proyectos en un solo lugar')}</h2>
      <p>{t('El portafolio junta varios archivos de proyecto (.md) para ver su avance, atrasos y actividades sin abrirlos uno por uno. Puedes editar las actividades desde aquí: cada proyecto se toma solo en tu primer cambio y se suelta solo tras unos minutos sin cambios.')}</p>
      <p className="nd">{t('Agrega archivos sueltos o una carpeta (se leen todos sus .md, y los nuevos entran solos). Pueden estar en carpetas distintas o en una ruta compartida.')}</p>
      {!disponible && <p className="nd"><Ico n="alerta" t={14} /> {t('Este navegador no puede elegir archivos del equipo; usa Chrome o Edge.')}</p>}
      <div className="barra"><button type="button" className="prim" disabled={!disponible} onClick={onArchivos}><Ico n="archivo" /> {t('Agregar archivos')}</button>
        <button type="button" disabled={!disponible} onClick={onCarpeta}><Ico n="carpeta" /> {t('Agregar carpeta')}</button>
        <button type="button" disabled={!disponible} onClick={onNuevoProyecto}><Ico n="mas" /> {t('Nuevo proyecto')}</button>
        <button type="button" onClick={onImportar}><Ico n="subir" /> {t('Importar portafolio')}</button>
        {onAbrirCompartido && <button type="button" onClick={onAbrirCompartido}><Ico n="cadena" /> {t('Abrir portafolio compartido…')}</button>}</div>
    </div>
  );
}
