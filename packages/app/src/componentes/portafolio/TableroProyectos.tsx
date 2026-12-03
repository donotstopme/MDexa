import { useMemo } from 'react';
import { claseHito, cuandoEs, resumenProyecto, type ResumenProyecto } from '@mdexa/core';
import type { OrigenVista, ProyectoVista } from '../../estado/portafolio';
import { t, useIdioma } from '../../estado/idioma';
import { Ico } from '../../original/iconos';
import { fmtHora, fmtTxt } from '../../original/piezas';
import { COLOR_HITO } from '../DialogoHitos';
import { claseColor, useProyectos } from '../../estado/proyectos';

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
function AvisoOrigen({ o, onReconfirmar }: { o: OrigenVista; onReconfirmar(id: string): void }) {
  if (o.estado === 'ok') return null;
  const carpeta = o.origen.tipo === 'carpeta';
  return o.estado === 'permiso' ? (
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

function Tarjeta({ f, ed, onAbrir, onQuitar, onReconfirmar }: { f: Fila; ed?: EdicionTarjetas; onAbrir(ref: string): void; onQuitar(o: OrigenVista): void; onReconfirmar(id: string): void }) {
  const { p, r, origen } = f;
  const colores = useProyectos();
  const aviso = origen && origen.estado !== 'ok' ? <AvisoOrigen o={origen} onReconfirmar={onReconfirmar} /> : null;
  const mio = !!ed?.tomados.has(p.ref), propioSinSesion = !!ed && !mio && !!r?.editando && r.editando.usuario === ed.usuario;
  const otro = !!ed && !mio && !propioSinSesion && !!r?.editando;
  const botones = (
    <div className="pf-botones">
      {ed && r && (mio || propioSinSesion
        ? <button type="button" onClick={() => ed.onSoltar(p.ref)}><Ico n="abierto" /> {t('Soltar')}</button>
        : <button type="button" disabled={origen?.estado !== 'ok'} onClick={() => ed.onTomar(p.ref)}><Ico n="lapiz" /> {t('Tomar')}</button>)}
      {r && <button type="button" className="prim" disabled={origen?.estado !== 'ok'} onClick={() => onAbrir(p.ref)}><Ico n="carpeta" /> {t('Abrir proyecto')}</button>}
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
    <article className={`card pf-card${colores ? ` pf-c ${claseColor(colores, p.nombre)}` : ''}${mio ? ' pf-tomado' : ''}`} data-ref={p.ref}>
      <div className="pf-cab">
        <div className="pf-tit"><h3 title={p.nombre}>{colores && <i className="pf-pt" />}{p.nombre}</h3><div className="nd pf-arch" title={p.archivo}><Ico n="archivo" t={13} /> {p.archivo}</div></div>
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
  /** Con edición: estado de candado por tarjeta y botones Tomar y Soltar */
  edicion?: EdicionTarjetas;
}

/** Resumen del portafolio: totales y una tarjeta por proyecto */
export function TableroProyectos({ proyectos, origenes, hoy, ahora, orden, onOrden, onAbrir, onQuitar, onReconfirmar, edicion }: PropsTablero) {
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
      <div className="pf-grid">
        {filas.map(f => <Tarjeta key={f.p.ref} f={f} ed={edicion} onAbrir={onAbrir} onQuitar={onQuitar} onReconfirmar={onReconfirmar} />)}
        {huerfanos.map(o => (
          <article key={o.origen.id} className="card pf-card pf-error" data-origen={o.origen.id}>
            <div className="pf-cab"><div className="pf-tit"><h3 title={o.origen.nombre}>{o.origen.nombre}</h3><div className="nd pf-arch"><Ico n={o.origen.tipo === 'carpeta' ? 'carpeta' : 'archivo'} t={13} /> {o.origen.tipo === 'carpeta' ? t('Carpeta') : t('Archivo')}</div></div></div>
            <AvisoOrigen o={o} onReconfirmar={onReconfirmar} />
            <div className="pf-botones"><button type="button" onClick={() => onQuitar(o)}><Ico n="basura" /> {t('Quitar del portafolio')}</button></div>
          </article>))}
      </div>
      {origenes.length > 0 && origenes.every(o => o.estado === 'ok') && !filas.length && <p className="nd pf-nada">{t('Los orígenes elegidos no tienen archivos de proyecto de MDexa.')}</p>}
    </div>
  );
}
