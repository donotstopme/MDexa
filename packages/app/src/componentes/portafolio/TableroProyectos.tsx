import { useMemo } from 'react';
import { N_COLORES_PROYECTO, claseHito, colorProyecto, cuandoEs, resumenProyecto, type ResumenProyecto } from '@mdexa/core';
import type { OrigenVista, ProyectoVista } from '../../estado/portafolio';
import { t, useIdioma } from '../../estado/idioma';
import { Ico } from '../../original/iconos';
import { fmtHora, fmtTxt } from '../../original/piezas';
import { COLOR_HITO } from '../DialogoHitos';
import { claseColor, useProyectos } from '../../estado/proyectos';
import { ColorProyecto } from './ColorProyecto';
import { PanelAlertas } from './PanelAlertas';
import type { Alerta } from '@mdexa/core';

export type OrdenProyectos = 'atraso' | 'nombre' | 'avance';
export const ORDENES_PROYECTOS: Record<OrdenProyectos, string> = { atraso: 'Más atrasados primero', nombre: 'Nombre', avance: 'Menor avance primero' };

interface Fila { p: ProyectoVista; r: ResumenProyecto | null; origen: OrigenVista | undefined }

const GRAVEDAD: Record<string, number> = { 'es-rojo': 0, 'es-amar': 1, 'es-gris': 2, 'es-verde': 3 };
const gravedad = (r: ResumenProyecto | null) => (r ? (r.ritmo ? GRAVEDAD[r.ritmo.cls] ?? 2 : 2) : -1);

export function ordenarFilas<T extends { r: ResumenProyecto | null; p: { nombre: string } }>(filas: T[], orden: OrdenProyectos): T[] {
  const nom = (a: T, b: T) => a.p.nombre.localeCompare(b.p.nombre, 'es');
  return [...filas].sort((a, b) => {
    if (orden === 'nombre') return nom(a, b);
    if (orden === 'avance') return (a.r?.avance.pct ?? -1) - (b.r?.avance.pct ?? -1) || nom(a, b);
    return gravedad(a.r) - gravedad(b.r) || (b.r?.conteos.vencidas ?? 0) - (a.r?.conteos.vencidas ?? 0) || nom(a, b);
  });
}

/** Aviso de un origen que no se puede leer (con su botón para reconfirmar el permiso) */
function AvisoOrigen({ o, onReconfirmar, onReconectar }: { o: OrigenVista; onReconfirmar(id: string): void; onReconectar?(id: string): void }) {
  if (o.estado === 'ok') return null;
  const carpeta = o.origen.tipo === 'carpeta';
  return o.estado === 'reconectar' ? (
    <div className="pf-aviso" role="alert"><Ico n="portafolio" t={15} /><span>{carpeta ? t('Por reconectar: elige en este equipo la carpeta «{n}».', { n: o.origen.nombre }) : t('Por reconectar: elige en este equipo el archivo «{n}».', { n: o.origen.nombre })}{o.origen.pista ? <small className="nd pf-pista"> {t('En el equipo de origen estaba en {r}', { r: o.origen.pista })}</small> : null}</span>
      {onReconectar && <button type="button" className="prim" onClick={() => onReconectar(o.origen.id)}><Ico n={carpeta ? 'carpeta' : 'archivo'} /> {carpeta ? t('Elegir carpeta…') : t('Elegir archivo…')}</button>}</div>
  ) : o.estado === 'permiso' ? (
    <div className="pf-aviso" role="alert"><Ico n="candado" t={15} /><span>{carpeta ? t('Falta el permiso para leer la carpeta «{n}».', { n: o.origen.nombre }) : t('Falta el permiso para leer «{n}».', { n: o.origen.nombre })}</span>
      <button type="button" className="prim" onClick={() => onReconfirmar(o.origen.id)}>{t('Reconfirmar permiso')}</button></div>
  ) : (
    <div className="pf-aviso" role="alert"><Ico n="alerta" t={15} /><span>{carpeta ? t('No se encuentra la carpeta «{n}».', { n: o.origen.nombre }) : t('No se encuentra «{n}».', { n: o.origen.nombre })} {t('¿Se movió o la red no responde?')}</span></div>
  );
}

/** Lo que la tarjeta necesita para editar: qué proyectos tienes tomados y cómo tomarlos o soltarlos */
export interface EdicionTarjetas {
  tomados: ReadonlyMap<string, string>; sinPermiso: ReadonlySet<string>; usuario: string; inactividadMin: number;
  onTomar(ref: string): void; onSoltar(ref: string): void;
}

function Tarjeta({ f, ed, archivado, onArchivar, onAbrir, onQuitar, onReconfirmar, onReconectar, onEditarMeta, onRespaldos, onCopia, onSprint, colorElegido, onColor, onColorEquipo }: { f: Fila; ed?: EdicionTarjetas; /** Está archivado (sólo se ve mezclado con «Mostrar archivados») */ archivado?: boolean; onArchivar?(ref: string, si: boolean): void; onAbrir(ref: string): void; onQuitar(o: OrigenVista): void; onReconfirmar(id: string): void; onReconectar?(id: string): void; onEditarMeta?(ref: string): void; onRespaldos?(ref: string): void; onCopia?(ref: string): void; onSprint?(ref: string): void; colorElegido?(ref: string): number | undefined; onColor?(ref: string, c: number | null): void; onColorEquipo?(ref: string, c: number | null): void }) {
  const { p, r, origen } = f;
  const colores = useProyectos();
  const aviso = origen && origen.estado !== 'ok' ? <AvisoOrigen o={origen} onReconfirmar={onReconfirmar} onReconectar={onReconectar} /> : null;
  const mio = !!ed?.tomados.has(p.ref), propioSinSesion = !!ed && !mio && !!r?.editando && r.editando.usuario === ed.usuario;
  const otro = !!ed && !mio && !propioSinSesion && !!r?.editando;
  const botones = (
    <div className="pf-botones">
      {ed && r && !archivado && (mio || propioSinSesion
        ? <button type="button" onClick={() => ed.onSoltar(p.ref)}><Ico n="abierto" /> {t('Soltar')}</button>
        : <button type="button" disabled={origen?.estado !== 'ok'} onClick={() => ed.onTomar(p.ref)}><Ico n="lapiz" /> {t('Tomar')}</button>)}
      {r && onEditarMeta && !archivado && <button type="button" disabled={origen?.estado !== 'ok'} onClick={() => onEditarMeta(p.ref)} title={t('Cambiar el nombre del proyecto y su meta de inicio y fin')}><Ico n="bandera" /> {t('Editar meta')}</button>}
      {r && <button type="button" className="prim" disabled={origen?.estado !== 'ok'} onClick={() => onAbrir(p.ref)}><Ico n="carpeta" /> {t('Abrir proyecto')}</button>}
      {r && onArchivar && <button type="button" className="pf-archivar" onClick={() => onArchivar(p.ref, !archivado)} title={archivado ? t('Vuelve a mostrar el proyecto con su color, sin perder nada') : t('Oculta el proyecto del Resumen, las vistas, las alertas y los reportes sin quitarlo del portafolio (sólo en este equipo)')}><Ico n="archivo" /> {archivado ? t('Desarchivar') : t('Archivar')}</button>}
      {r && origen?.estado === 'ok' && (onRespaldos || onCopia || onSprint) && (
        <span className="pf-mas" role="group" aria-label={t('Más acciones del proyecto')}>
          {onRespaldos && !archivado && <button type="button" className="ico-btn" title={t('Respaldos de este proyecto')} aria-label={t('Respaldos de este proyecto')} onClick={() => onRespaldos(p.ref)}><Ico n="capas" t={15} /></button>}
          {onCopia && <button type="button" className="ico-btn" title={t('Descargar copia .md')} aria-label={t('Descargar copia .md')} onClick={() => onCopia(p.ref)}><Ico n="descargar" t={15} /></button>}
          {onSprint && !archivado && <button type="button" className="ico-btn" title={t('Nuevo sprint con actividades de este proyecto')} aria-label={t('Nuevo sprint con actividades de este proyecto')} onClick={() => onSprint(p.ref)}><Ico n="sprint" t={15} /></button>}
        </span>)}
      {origen && <button type="button" onClick={() => onQuitar(origen)}><Ico n="basura" /> {t('Quitar del portafolio')}</button>}
    </div>
  );
  if (!r) return (
    <article className="card pf-card pf-error" data-ref={p.ref}>
      <div className="pf-cab"><div className="pf-tit"><h3 title={p.nombre}>{p.nombre}</h3><div className="nd pf-arch"><Ico n="archivo" t={13} /> {p.archivo}</div></div></div>
      <div className="pf-aviso" role="alert"><Ico n="alerta" t={15} /><span>{p.error || t('No se pudo leer este proyecto.')}</span></div>
      {aviso}{botones}
    </article>
  );
  const c = r.conteos;
  return (
    <article className={`card pf-card${colores ? ` pf-c ${claseColor(colores, p.nombre)}` : ''}${mio ? ' pf-tomado' : ''}${archivado ? ' pf-archivada' : ''}`} data-ref={p.ref}>
      <div className="pf-cab">
        <div className="pf-tit"><h3 title={p.nombre}>{colores && <i className="pf-pt" />}{p.nombre}</h3><div className="nd pf-arch" title={p.archivo}><Ico n="archivo" t={13} /> {p.archivo}</div></div>
        {colores && onColor && <ColorProyecto proyecto={p.nombre} actual={colores.get(p.nombre) ?? 0} elegido={colorElegido?.(p.ref)} onElegir={c => onColor(p.ref, c)} onEquipo={onColorEquipo ? c => onColorEquipo(p.ref, c) : undefined} />}
        {archivado && <span className="chip pf-sello" title={t('Archivado: no cuenta en las vistas, alertas ni reportes salvo que lo muestres')}>{t('Archivado')}</span>}
        {r.ritmo && <span className={`ritmo ${r.ritmo.cls}`} title={r.ritmo.det}>{r.ritmo.txt}</span>}
      </div>
      {r.metaInicio || r.metaFin
        ? <div className="pf-rango"><Ico n="bandera" t={13} /> {fmtTxt(r.metaInicio) || '—'} → {fmtTxt(r.metaFin) || '—'}</div>
        : <div className="pf-rango nd">{t('Sin meta definida')}</div>}
      <div className="pf-prog">
        {r.tiempoPct !== null && <div><div className="fila-p"><span>{t('Tiempo')}</span><span>{r.tiempoPct}%</span></div><div className="bar"><div className="f-azul" style={{ width: `${r.tiempoPct}%` }} /></div></div>}
        <div><div className="fila-p"><span title={t('No cuentan las actividades en Backlog ni las canceladas')}>{t('Terminadas')}</span><span>{t('{h} de {n}', { h: r.avance.terminadas, n: r.avance.medibles })} · {r.avance.pct}%</span></div>
          <div className="bar"><div className="f-verde" style={{ width: `${r.avance.pct}%` }} /></div></div>
      </div>
      <div className="pf-cifras">
        <span title={t('Actividades')}><b>{c.total}</b> {t('{n|actividad|actividades}', { n: c.total })}</span>
        <span className={c.vencidas ? 'chip venc' : 'nd'}>{t('Vencidas: {n}', { n: c.vencidas })}</span>
        <span className={c.bloqueadas ? 'chip es-amar' : 'nd'}>{t('Bloqueadas: {n}', { n: c.bloqueadas })}</span>
        {r.avisosVigentes > 0 && <span className="chip es-azul" title={t('Avisos vigentes del equipo')}><Ico n="aviso" t={12} /> {r.avisosVigentes}</span>}
      </div>
      {r.proximosHitos.length > 0 && (
        <div className="pf-hitos">
          <span className="etq"><Ico n="bandera" t={12} /> {t('Próximos hitos')}</span>
          {r.proximosHitos.map(h => (
            <div key={h.id} className="pf-hito" title={h.nombre}><i className={`hito-punto ${claseHito({}, h.estado)}`} /><span className="pf-hito-nom">{h.nombre}</span>
              <span className="nd">{fmtTxt(h.fecha)}{h.fecha && ` (${cuandoEs(h.fecha)})`}</span><b className={COLOR_HITO[h.estado]}>{t(h.estado)}</b></div>))}
        </div>)}
      {mio
        ? <div className="pf-edita pf-mio" title={t('Se suelta solo tras {m} min sin cambios tuyos', { m: ed!.inactividadMin })}><Ico n="lapiz" t={14} /> {t('Tomado por ti desde {h}', { h: fmtHora(ed!.tomados.get(p.ref) || '') })}</div>
        : propioSinSesion
          ? <div className="pf-edita" title={t('Desde {h}', { h: fmtHora(r.editando!.desde) })}><Ico n="candado" t={14} /> {t('Quedó tomado a tu nombre')}</div>
          : r.editando
            ? <div className="pf-edita" title={t('Desde {h}', { h: fmtHora(r.editando.desde) })}><Ico n="candado" t={14} /> {t('{n} está editando', { n: r.editando.usuario })}</div>
            : ed && (ed.sinPermiso.has(p.ref)
              ? <div className="pf-edita"><Ico n="alerta" t={14} /> {t('Sin permiso de escritura')}</div>
              : <div className="pf-edita pf-libre"><Ico n="abierto" t={14} /> {t('Libre para editar')}</div>)}
      {aviso}
      {botones}
    </article>
  );
}

export interface PropsTablero {
  proyectos: ProyectoVista[]; origenes: OrigenVista[];
  hoy: string; ahora?: number;
  orden: OrdenProyectos; onOrden(o: OrdenProyectos): void;
  onAbrir(ref: string): void; onQuitar(o: OrigenVista): void; onReconfirmar(id: string): void;
  /** Origen importado sin elegir todavía en este equipo */
  onReconectar?(id: string): void;
  /** Más acciones de cada proyecto: respaldos, copia .md y nuevo sprint */
  onRespaldos?(ref: string): void; onCopia?(ref: string): void; onSprint?(ref: string): void;
  /** Alertas del Resumen (franja plegable, sin nada si no hay) y qué hacer al pulsar una */
  alertas?: Alerta[]; alertasAbiertas?: boolean; onAlertasAbiertas?(v: boolean): void; onAlerta?(a: Alerta): void;
  /** Gráfica de avance combinada y por proyecto (plegable) */
  avance?: React.ReactNode;
  /** Archivar: acción de cada tarjeta, interruptor «Mostrar archivados» y sección «Archivados (n)» al final */
  archivados?: ProyectoVista[]; verArchivados?: boolean; onVerArchivados?(v: boolean): void; onArchivar?(ref: string, si: boolean): void; esArchivado?(ref: string): boolean;
  /** Abre el formulario de meta del proyecto (nombre, inicio y fin) */
  onEditarMeta?(ref: string): void;
  /** Con edición: estado de candado por tarjeta y botones Tomar y Soltar */
  edicion?: EdicionTarjetas;
  /** Color elegido por la persona para un proyecto (undefined: automático) y cómo cambiarlo (sólo en este equipo) */
  colorElegido?(ref: string): number | undefined; onColor?(ref: string, c: number | null): void;
  /** Portafolio compartido: sugerir el color al equipo */
  onColorEquipo?(ref: string, c: number | null): void;
}

/** Resumen del portafolio: totales y una tarjeta por proyecto */
export function TableroProyectos({ proyectos, origenes, hoy, ahora, orden, onOrden, onAbrir, onQuitar, onReconfirmar, onReconectar, onEditarMeta, onRespaldos, onCopia, onSprint, archivados, verArchivados, onVerArchivados, onArchivar, esArchivado, alertas, alertasAbiertas, onAlertasAbiertas, onAlerta, avance, edicion, colorElegido, onColor, onColorEquipo }: PropsTablero) {
  const idioma = useIdioma();
  const filas = useMemo(() => {
    const ts = ahora ?? Date.now();
    const por = new Map(origenes.map(o => [o.origen.id, o]));
    return ordenarFilas(proyectos.map<Fila>(p => ({ p, r: p.doc ? resumenProyecto(p.doc, hoy, ts) : null, origen: por.get(p.origen) })), orden);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectos, origenes, hoy, ahora, orden, idioma]);
  // Orígenes que no entregaron ningún proyecto (sin permiso o no encontrados): se muestran para poder reconfirmar o quitar
  const huerfanos = origenes.filter(o => o.estado !== 'ok' && !o.proyectos.length);
  const tot = filas.reduce((s, f) => (f.r ? {
    act: s.act + f.r.conteos.total, venc: s.venc + f.r.conteos.vencidas, blo: s.blo + f.r.conteos.bloqueadas, ter: s.ter + f.r.avance.terminadas, med: s.med + f.r.avance.medibles,
  } : s), { act: 0, venc: 0, blo: 0, ter: 0, med: 0 });
  const pct = tot.med ? Math.round(tot.ter * 100 / tot.med) : 0;
  return (
    <div className="pf-resumen" id="pfResumen">
      <div className="pf-totales">
        <div className="pf-tot"><b>{filas.length}</b><span>{t('{n|proyecto|proyectos}', { n: filas.length })}</span></div>
        <div className="pf-tot"><b>{tot.act}</b><span>{t('{n|actividad|actividades}', { n: tot.act })}</span></div>
        <div className={`pf-tot ${tot.venc ? 'es-rojo' : ''}`}><b>{tot.venc}</b><span>{t('{n|vencida|vencidas}', { n: tot.venc })}</span></div>
        <div className={`pf-tot ${tot.blo ? 'es-amar' : ''}`}><b>{tot.blo}</b><span>{t('{n|bloqueada|bloqueadas}', { n: tot.blo })}</span></div>
        <div className="pf-tot pf-tot-av"><b>{pct}%</b><span>{t('avance global')} · {t('{h} de {n}', { h: tot.ter, n: tot.med })}</span>
          <div className="bar"><div className="f-verde" style={{ width: `${pct}%` }} /></div></div>
        <label className="pf-orden"><span className="nd">{t('Ordenar por')}</span>
          <select aria-label={t('Ordenar proyectos')} value={orden} onChange={e => onOrden(e.target.value as OrdenProyectos)}>
            {(Object.keys(ORDENES_PROYECTOS) as OrdenProyectos[]).map(k => <option key={k} value={k}>{t(ORDENES_PROYECTOS[k])}</option>)}</select></label>
      </div>
      {onVerArchivados && (!!archivados?.length || verArchivados) && (
        <label className="pf-ver-arch"><input type="checkbox" role="switch" checked={!!verArchivados} onChange={e => onVerArchivados(e.target.checked)} /> <span>{t('Mostrar archivados')}</span></label>)}
      {alertas && onAlerta && <PanelAlertas alertas={alertas} abierto={alertasAbiertas ?? true} onAbierto={v => onAlertasAbiertas?.(v)} onIr={onAlerta} />}
      {avance}
      <div className="pf-grid">
        {filas.map(f => <Tarjeta key={f.p.ref} f={f} ed={edicion} onAbrir={onAbrir} onQuitar={onQuitar} onReconfirmar={onReconfirmar} onReconectar={onReconectar} onEditarMeta={onEditarMeta} onRespaldos={onRespaldos} onCopia={onCopia} onSprint={onSprint} colorElegido={colorElegido} onColor={onColor} onColorEquipo={onColorEquipo} archivado={esArchivado?.(f.p.ref)} onArchivar={onArchivar} />)}
        {huerfanos.map(o => (
          <article key={o.origen.id} className="card pf-card pf-error" data-origen={o.origen.id}>
            <div className="pf-cab"><div className="pf-tit"><h3 title={o.origen.nombre}>{o.origen.nombre}</h3><div className="nd pf-arch"><Ico n={o.origen.tipo === 'carpeta' ? 'carpeta' : 'archivo'} t={13} /> {o.origen.tipo === 'carpeta' ? t('Carpeta') : t('Archivo')}</div></div></div>
            <AvisoOrigen o={o} onReconfirmar={onReconfirmar} onReconectar={onReconectar} />
            <div className="pf-botones"><button type="button" onClick={() => onQuitar(o)}><Ico n="basura" /> {t('Quitar del portafolio')}</button></div>
          </article>))}
      </div>
      {origenes.length > 0 && origenes.every(o => o.estado === 'ok') && !filas.length && !archivados?.length && <p className="nd pf-nada">{t('Los orígenes elegidos no tienen archivos de proyecto de MDexa.')}</p>}
      {!filas.length && !!archivados?.length && !verArchivados && (
        <div className="pf-vacio-arch" role="status"><Ico n="archivo" t={18} />
          <div><b>{t('Todos los proyectos están archivados')}</b><div className="nd">{t('No hay nada que mostrar en el Resumen ni en las vistas. Desarchiva uno abajo o muestra los archivados.')}</div></div>
          {onVerArchivados && <button type="button" className="prim" onClick={() => onVerArchivados(true)}>{t('Mostrar archivados')}</button>}</div>)}
      {!!archivados?.length && !verArchivados && (
        <section className="pf-archivados" aria-label={t('Proyectos archivados')}>
          <details>
            <summary><Ico n="archivo" t={15} /> <b>{t('Archivados ({n})', { n: archivados.length })}</b> <span className="nd">{t('Fuera del Resumen, las vistas, las alertas y los reportes')}</span></summary>
            <div className="pf-ar-lista">
              {archivados.map(p => {
                const r = p.doc ? resumenProyecto(p.doc, hoy, ahora ?? Date.now()) : null, o = origenes.find(x => x.origen.id === p.origen);
                return (
                  <article key={p.ref} className={`pf-ar-item pf-c pfc${(colorElegido?.(p.ref) ?? colorProyecto(p.nombre)) % N_COLORES_PROYECTO}`} data-ref={p.ref}>
                    <div className="pf-ar-tit"><h4 title={p.nombre}><i className="pf-pt" />{p.nombre}</h4>
                      {r ? <div className="pf-ar-av"><span>{t('Avance final')}</span><div className="bar"><div className="f-verde" style={{ width: `${r.avance.pct}%` }} /></div><b>{r.avance.pct}%</b>
                        <span className="nd">{t('{h} de {n}', { h: r.avance.terminadas, n: r.avance.medibles })}</span></div> : <div className="nd">{p.error || t('No se pudo leer este proyecto.')}</div>}</div>
                    <div className="pf-ar-bot">
                      {onArchivar && <button type="button" onClick={() => onArchivar(p.ref, false)}><Ico n="archivo" /> {t('Desarchivar')}</button>}
                      {r && <button type="button" className="prim" disabled={o?.estado !== 'ok'} onClick={() => onAbrir(p.ref)}><Ico n="carpeta" /> {t('Abrir proyecto')}</button>}
                    </div>
                  </article>);
              })}
            </div>
          </details>
        </section>)}
    </div>
  );
}
