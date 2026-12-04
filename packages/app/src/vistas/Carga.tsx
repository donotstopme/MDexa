import { useState } from 'react';
import { EST, TAMANOS, calcularCarga, colorNegocio, conflictosDeCarga, lunesDe, negocioDe, nivelCarga, nomCorto, partesNegocio, type Actividad, type CeldaCarga, type Documento } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { ChipEstado, fmtCorta } from '../original/piezas';
import { t, useIdioma } from '../estado/idioma';
import { NegocioTag, claseColor, useProyectos } from '../estado/proyectos';

const r1 = (n: number) => Math.round(n * 10) / 10;
const SEMANAS = [4, 6, 8, 12];
const leerNum = (k: string, def: number) => { try { return parseFloat(localStorage.getItem(k) || '') || def; } catch { return def; } };
const guardar = (k: string, v: number) => { try { localStorage.setItem(k, String(v)); } catch { /* sin almacenamiento local */ } };

export function Carga({ doc, lista, hoy, onIr, msgVacio }: { doc: Documento; lista: Actividad[]; hoy: string; onIr(id: number): void; msgVacio: string }) {
  useIdioma();
  const colores = useProyectos();
  const [cap, setCap] = useState(() => Math.max(1, leerNum('mdexa.capacidad', 40)));
  const [nSem, setNSem] = useState(() => (SEMANAS.includes(leerNum('mdexa.cargaSem', 6)) ? leerNum('mdexa.cargaSem', 6) : 6));
  const [sel, setSel] = useState<string | null>(null);
  if (!doc.actividades.length) return <div className="carga"><div className="vacio">{msgVacio}</div></div>;
  const { semanas, filas } = calcularCarga(lista, hoy, nSem), l0 = lunesDe(hoy);
  // Portafolio: personas sobreasignadas entre varios proyectos (regla en core/portafolio-alertas.ts; mismas horas y capacidad que esta vista)
  const conflictos = colores ? conflictosDeCarga(lista, hoy, cap, nSem) : [];
  const multi = new Set(conflictos.map(c => `${c.persona}|${semanas.indexOf(c.semana)}`));
  const celda = (c: CeldaCarga, clave: string, clase: string) => (
    <td key={clave} className={`cg ${clase} ${sel === clave ? 'sel' : ''}${multi.has(clave) ? ' pf-multi' : ''}`} onClick={() => setSel(sel === clave ? null : clave)}
      title={c.acts.length ? t('{n} {n|actividad|actividades} · {h} h', { n: c.acts.length, h: r1(c.h) }) : t('Sin actividades')}>
      {c.acts.length ? <><b>{r1(c.h)} h</b><span>{t('{n} act.', { n: c.acts.length })}</span></> : <span className="nd">—</span>}
    </td>
  );
  let det: { quien: string; titulo: string; acts: Actividad[] } | null = null;
  if (sel) {
    const i = sel.lastIndexOf('|'), p = sel.slice(0, i), k = sel.slice(i + 1), f = filas.find(x => x.p === p);
    const c = f && (k === 'atr' ? f.atr : k === 'des' ? f.despues : k === 'sinf' ? f.sinf : f.celdas[+k]);
    if (c?.acts.length) det = { quien: p || t('Sin responsable'), acts: c.acts, titulo: k === 'atr' ? t('atrasadas') : k === 'des' ? t('después') : k === 'sinf' ? t('sin fecha') : t('semana del {f}', { f: fmtCorta(semanas[+k]) }) };
  }
  return (
    <div className="carga">
      <div className="cg-barra">
        <label>{t('Capacidad por persona')} <input type="number" min={1} max={80} step={1} value={cap} onChange={e => { const v = Math.max(1, +e.target.value || 40); setCap(v); guardar('mdexa.capacidad', v); }} /> {t('h/semana')}</label>
        <label>{t('Semanas')} <select value={nSem} onChange={e => { setNSem(+e.target.value); guardar('mdexa.cargaSem', +e.target.value); }}>{SEMANAS.map(n => <option key={n}>{n}</option>)}</select></label>
        <span className="cg-ley"><i className="c1" />{t('hasta 50%')}<i className="c2" />{t('hasta 85%')}<i className="c3" />{t('lleno')}<i className="c4" />{t('saturado (más de {n} h)', { n: cap })}</span>
      </div>
      {!filas.length
        ? <div className="vacio"><Ico n="check" t={24} /><p>{t('No hay actividades abiertas')}{lista.length < doc.actividades.length ? t(' con los filtros actuales') : ''}.</p></div>
        : <div className="cg-tabla-w"><table className="cg-tabla">
          <thead><tr><th>{t('Responsable')}</th><th className="cg-atr" title={t('Debían terminar antes de esta semana')}>{t('Atrasadas')}</th>
            {semanas.map(l => <th key={l} className={l === l0 ? 'hoy' : ''}>{t('Sem. {f}', { f: fmtCorta(l) })}{l === l0 ? t(' · esta') : ''}</th>)}
            <th title={t('Después de la última semana mostrada')}>{t('Después')}</th><th title={t('Sin fecha de inicio ni fin')}>{t('Sin fecha')}</th></tr></thead>
          <tbody>{filas.map(f => {
            const sat = f.celdas.filter(c => c.h > cap).length;
            return (
              <tr key={f.p} className={conflictos.some(c => c.persona === f.p) ? 'pf-cg-multi' : undefined}>
                <th className="cg-nom"><Ico n="usuario" t={14} /> {f.p || t('Sin responsable')}
                  {sat > 0 && <span className="cg-sat" title={t('Semanas con más de {n} h', { n: cap })}> {t('Saturado {n} {n|semana|semanas}', { n: sat })}</span>}
                  {colores && (() => {
                    // Portafolio: cuántas actividades abiertas tiene la persona en cada proyecto (los colores de las demás vistas)
                    const unicas = new Map<number, Actividad>();
                    for (const c of [f.atr, ...f.celdas, f.despues, f.sinf]) for (const a of c.acts) unicas.set(a.id, a);
                    const por = new Map<string, number>();
                    for (const a of unicas.values()) { const pn = partesNegocio(a.negocio).proyecto; por.set(pn, (por.get(pn) ?? 0) + 1); }
                    return <div className="pf-cg-proy">{[...por].sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([pn, n]) => (
                      <span key={pn} className={`pf-etq ${claseColor(colores, pn)}`} title={t('{n} {n|actividad|actividades} en {p}', { n, p: pn })}><i className="pf-pt" />{pn} <b>{n}</b></span>))}</div>;
                  })()}
                  {colores && conflictos.filter(c => c.persona === f.p).map(c => (
                    <div key={c.semana} className="pf-cg-conf" role="note">
                      <b>{t('Sobreasignada entre proyectos')}</b> · {t('semana del {f}: {h} h de {c} h', { f: fmtCorta(c.semana), h: c.total, c: c.capacidad })}
                      <span className="pf-cg-proy">{c.desglose.map(d => <span key={d.proyecto} className={`pf-etq ${claseColor(colores, d.proyecto)}`}><i className="pf-pt" />{d.proyecto} <b>{t('{n} act. · {h} h', { n: d.n, h: d.h })}</b></span>)}</span>
                    </div>))}
                  {f.sinTam > 0 && <span className="nd cg-sintam" title={t('Sin tamaño no suman horas')}> · {t('{n} sin tamaño', { n: f.sinTam })}</span>}</th>
                {celda(f.atr, `${f.p}|atr`, f.atr.acts.length ? 'atr' : 'c0')}
                {f.celdas.map((c, i) => celda(c, `${f.p}|${i}`, nivelCarga(c.h, cap)))}
                {celda(f.despues, `${f.p}|des`, 'neutro')}{celda(f.sinf, `${f.p}|sinf`, 'neutro')}
              </tr>
            );
          })}</tbody></table></div>}
      <p className="nd cg-nota">{t('Horas estimadas según el tamaño (XS 1 h, S 4 h, M 8 h, L 16 h, XL 40 h), repartidas en los días hábiles entre inicio y fin; lo que ya pasó no cuenta. Solo actividades abiertas (sin terminadas ni canceladas) y con los filtros actuales. Clic en una celda para ver sus actividades.')}</p>
      {det && (
        <div className="cg-det"><h3><Ico n="usuario" t={15} /> {det.quien} · {det.titulo} <span className="m-n">{det.acts.length}</span></h3>
          <ul>{det.acts.map(a => (
            <li key={a.id} onClick={() => onIr(a.id)}><ChipEstado e={EST(a)} /> <b>{nomCorto(a)}</b>{' '}
              {colores && <NegocioTag negocio={a.negocio} texto={false} />}<span className="nd">{((cn, txt) => (cn && txt ? <span className={`tag tag-col etq-${cn}`}>{txt}</span> : txt))(colorNegocio(a.negocio, doc.coloresNeg), colores ? partesNegocio(a.negocio).negocio : negocioDe(a))}{colores && !partesNegocio(a.negocio).negocio ? '' : ' · '}{a.tamano ? `${a.tamano} (${TAMANOS[a.tamano].h} h)` : t('sin tamaño')} · {fmtCorta(a.inicio) || '—'} → {fmtCorta(a.fin) || '—'}</span></li>))}</ul></div>
      )}
    </div>
  );
}
