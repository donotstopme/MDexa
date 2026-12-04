import { useEffect, useRef, useState } from 'react';
import { ESTADOS, PRIORIDADES, colorNegocio, SIN_ETQ, SIN_HITO, SIN_NEGOCIO, hitosOrdenados, SIN_PRI, SIN_RESP, SIN_TAM, TAMANOS, colorEtq, etqs, negocioDe, todasEtq, unicos, type Agrupar, type Documento } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { COLS_OPC, VISTAS, type UI, type Vista } from '../estado/ui';
import { Msel } from './Msel';
import { t } from '../estado/idioma';

const SINES = new Set([SIN_NEGOCIO, SIN_RESP, SIN_TAM, SIN_PRI, SIN_ETQ, SIN_HITO]);
/** Los comodines «Sin …» se traducen; los demás valores son datos y se muestran tal cual */
const sinT = (v: string) => (SINES.has(v) ? t(v) : v);
/** Valores fijos de la aplicación (estados, prioridades, tamaños, filtros especiales) */
const fijoT = (v: string) => t(v);

const ICO_VISTA: Record<Vista, string> = { lista: 'lista', gantt: 'gantt', kanban: 'tablero', cal: 'calendario', mias: 'usuario', carga: 'carga' };
const TIT_VISTA: Record<Vista, string> = {
  lista: 'Vista de lista', gantt: 'Vista de línea de tiempo', kanban: 'Tablero por estado', cal: 'Calendario mensual por fecha fin',
  mias: 'Las actividades asignadas a ti', carga: 'Carga de trabajo por persona y semana',
};

function Columnas({ ui }: { ui: UI }) {
  const [abierto, setAbierto] = useState(false);
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const f = (e: PointerEvent) => { if (!r.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f);
  }, [abierto]);
  const n = ui.colsOcultas.size;
  return (
    <div ref={r} className={`msel cols ${abierto ? 'abierto' : ''} ${n ? 'activo' : ''}`}>
      <button type="button" className="msel-btn" title={t('Columnas visibles en la lista')} aria-label={t('Columnas')} aria-haspopup="true" onClick={() => setAbierto(a => !a)}>
        <Ico n="columnas" t={15} />{!!n && <span className="msel-txt">{t('{n} {n|oculta|ocultas}', { n })}</span>}<span className="msel-car">▾</span></button>
      {abierto && (
        <div className="msel-pop">
          <div className="msel-sep">{t('Mostrar en la lista')}</div>
          <label className="msel-op"><input type="checkbox" checked disabled /><span>{t('Actividad')}</span></label>
          {COLS_OPC.map(([k, nom]) => (
            <label key={k} className="msel-op"><input type="checkbox" checked={!ui.colsOcultas.has(k)} onChange={e => ui.setCol(k, e.target.checked)} />
              <span>{t(nom)}{k === 'negocio' && <span className="nd"> {t('(si no agrupas por negocio)')}</span>}</span></label>
          ))}
          <div className="msel-pie"><button type="button" onClick={ui.mostrarTodasCols}>{t('Mostrar todas')}</button></div>
        </div>
      )}
    </div>
  );
}

export function BarraFiltros({ doc, ui, personas, persona, editando, nBacklog, onNueva, onPresentar, resumen }: {
  doc: Documento; ui: UI; personas: string[]; persona: string; editando: boolean; nBacklog: number; onNueva(): void; onPresentar?(): void;
  /** Portafolio: pestaña «Resumen» antes de las seis vistas; con ella activa sólo se ven las pestañas */
  resumen?: { activo: boolean; onResumen(): void; onVista(): void };
}) {
  const f = ui.filtros, v = ui.vista, acts = doc.actividades;
  const negs = unicos(acts.map(a => a.negocio)), resp = unicos(acts.map(a => a.responsable)), etiquetas = todasEtq(acts);
  const enM = v === 'mias';
  return (
    <div className="filtros">
      <div className="f-sec">
        <div className="f-linea">
          <div className="seg" role="tablist">
            {resumen && <button role="tab" aria-label={t('Resumen')} aria-selected={resumen.activo} className={resumen.activo ? 'on' : ''} title={t('Una tarjeta por proyecto (tecla 0)')} onClick={resumen.onResumen}>
              <Ico n="portafolio" /><span>{t('Resumen')}</span></button>}
            {(Object.keys(VISTAS) as Vista[]).map((k, i) => (
              <button key={k} role="tab" aria-label={t(VISTAS[k])} aria-selected={v === k && !resumen?.activo} className={v === k && !resumen?.activo ? 'on' : ''} title={t('{v} (tecla {n})', { v: t(TIT_VISTA[k]), n: i + 1 })} onClick={() => { ui.setVista(k); resumen?.onVista(); }}>
                <Ico n={ICO_VISTA[k]} /><span>{t(VISTAS[k])}</span></button>
            ))}
          </div>
          {resumen?.activo ? null : <>
          <div className="buscar"><Ico n="buscar" />
            <input placeholder={t('Buscar…  ( / )')} value={f.texto} onChange={e => ui.setFiltros({ texto: e.target.value })}
              title={t('Busca en el nombre, negocio, responsable, etiquetas, subtareas, notas y #número. Varias palabras: deben estar todas.')} /></div>
          {enM && <label className="check" title={t('Ver actividades de')}><select aria-label={t('Ver actividades de')} value={persona} onChange={e => ui.setPersona(e.target.value)}>
            {!personas.length && <option value="">—</option>}{personas.map(p => <option key={p}>{p}</option>)}</select></label>}
          {v === 'gantt' && <select title={t('Escala de la línea de tiempo')} value={ui.zoom} onChange={e => ui.setZoom(e.target.value as 'dia' | 'semana' | 'mes')}>
            <option value="dia">{t('Día')}</option><option value="semana">{t('Semana')}</option><option value="mes">{t('Mes')}</option></select>}
          <label className="check" title={t('Mostrar u ocultar las actividades en Backlog')}>
            <input type="checkbox" checked={f.verBacklog} onChange={e => ui.setFiltros({ verBacklog: e.target.checked })} /> <span>{t('Backlog')}{nBacklog ? ` (${nBacklog})` : ''}</span></label>
          {v === 'lista' && <Columnas ui={ui} />}
          {onPresentar && <button type="button" className="f-ico" title={t('Presentar: modo presentación para juntas (tecla P)')} aria-label={t('Presentar')} onClick={onPresentar}><Ico n="presentar" /></button>}
          {!['mias', 'cal', 'carga'].includes(v) && (
            <label className="check" title={t('Agrupar por')}><Ico n="capas" t={15} /><select className="sel-agrupar" aria-label={t('Agrupar por')} title={t('Agrupar la lista, el tablero y la línea de tiempo por…')} value={ui.agrupar} onChange={e => ui.setAgrupar(e.target.value as Agrupar)}>
              {resumen && <option value="proyecto">{t('Proyecto')}</option>}<option value="negocio">{t('Negocio')}</option><option value="responsable">{t('Responsable')}</option><option value="prioridad">{t('Prioridad')}</option>
              <option value="estado">{t('Estado')}</option><option value="etiqueta">{t('Etiqueta')}</option><option value="hito">{t('Hito')}</option><option value="">{t('Sin agrupar')}</option></select></label>
          )}
          {editando && <button className="prim f-fin" title={t('Nueva actividad (tecla N)')} onClick={onNueva}><Ico n="mas" /> {t('Nueva')}</button>}
          </>}
        </div>
      </div>
      {!resumen?.activo && <div className="f-sec">
        <Msel etiqueta={sinT} todos="Todos los negocios" varios="negocios" sel={f.neg} onChange={neg => ui.setFiltros({ neg })} opciones={[...negs.map(n => (colorNegocio(n, doc.coloresNeg) ? { v: n, cls: `etq-punto etq-${colorNegocio(n, doc.coloresNeg)}` } : n)), ...(acts.some(a => !a.negocio) ? [SIN_NEGOCIO] : [])]} />
        {!enM && <Msel etiqueta={sinT} todos="Todos los responsables" varios="responsables" sel={f.resp} onChange={r => ui.setFiltros({ resp: r })} opciones={acts.some(a => !a.responsable) ? [...resp, SIN_RESP] : resp} />}
        <Msel etiqueta={fijoT} todos="Todos los estados" varios="estados" sel={f.est} onChange={est => ui.setFiltros({ est })}
          opciones={[...ESTADOS.map(e => ({ v: e, c: ({ Backlog: 'gris', Planeado: 'azul', 'En progreso': 'amar', Terminado: 'verde', Cancelado: 'rojo' } as Record<string, string>)[e] })),
            { v: 'Otros', sep: true }, 'Vencida', 'Bloqueada', 'Recurrente', 'Con novedades']} />
        <Msel etiqueta={fijoT} todos="Todos los tamaños" varios="tamaños" sel={f.tam} onChange={tam => ui.setFiltros({ tam })} opciones={[...Object.keys(TAMANOS), SIN_TAM]} />
        <Msel etiqueta={fijoT} todos="Todas las prioridades" varios="prioridades" sel={f.pri} onChange={pri => ui.setFiltros({ pri })} opciones={[...Object.keys(PRIORIDADES).map(p => ({ v: p, cls: `pri-punto pri-${p}` })), SIN_PRI]} />
        <Msel etiqueta={sinT} todos="Todas las etiquetas" varios="etiquetas" sel={f.etq} onChange={etq => ui.setFiltros({ etq })}
          opciones={[...etiquetas.map(t => ({ v: t, cls: `etq-punto etq-${colorEtq(t, doc.coloresEtq)}` })), ...(acts.some(a => !etqs(a).length) ? [SIN_ETQ] : [])]} />
        {!!doc.hitos.length && <Msel etiqueta={sinT} todos="Todos los hitos" varios="hitos" sel={f.hito} onChange={hito => ui.setFiltros({ hito })} opciones={[...hitosOrdenados(doc.hitos).map(h => (h.color ? { v: h.nombre, cls: `etq-punto etq-${h.color}` } : h.nombre)), SIN_HITO]} />}
      </div>}
    </div>
  );
}
export { negocioDe };
