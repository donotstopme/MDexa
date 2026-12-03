import { useState } from 'react';
import { EST, proyectoDeHito, claseHito, misHitos, normaliza, resumenMias, vencida, type Actividad, type Documento, type Estado, type Novedades } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { fmtCorta, fmtTxt } from '../original/piezas';
import { COLOR_HITO } from '../componentes/DialogoHitos';
import type { Edicion } from './Lista';
import type { Acciones, Seleccion } from './acciones';
import { TarjetaK } from './TarjetaK';
import { textoDeps } from './mover';
import { t, tx, useIdioma } from '../estado/idioma';
import { EtqProyecto, claseColor, useProyectos } from '../estado/proyectos';
import { conEstado, nomCorto, partesNegocio, pendientesAlMover } from '@mdexa/core';

const SEC: Record<string, { ic: string; c: string }> = {
  venc: { ic: 'alerta', c: 'rojo' }, hoy: { ic: 'reloj', c: 'amar' }, sem: { ic: 'calendario', c: 'azul' }, prox: { ic: 'calendario', c: 'azul' },
  luego: { ic: 'bandera', c: 'gris' }, sinf: { ic: 'calendario', c: 'gris' }, term: { ic: 'check', c: 'verde' },
};

export function Mias({ abrirProyecto, sel, doc, lista, quien, usuario, hoy, edicion, novIds, favs, onFav, acc, onEditar, onNombre, hayFiltros, msgVacio, onHito }: {
  onHito?(id: number): void;
  doc: Documento; lista: Actividad[]; quien: string; usuario: string; hoy: string; edicion?: Edicion; novIds?: Novedades['porId'];
  favs: Set<number>; onFav(id: number): void; acc: Acciones; sel?: Seleccion; onEditar(id: number): void; abrirProyecto?: boolean; onNombre(): void; hayFiltros: boolean; msgVacio: string;
}) {
  useIdioma();
  const colores = useProyectos();
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());   // secciones "plegadas" invertidas: term empieza plegada
  const ed = !!edicion;
  if (!lista.length && !doc.actividades.length) return <div className="mias"><div className="vacio">{msgVacio}</div></div>;
  if (!quien) return (
    <div className="mias"><div className="vacio"><Ico n="usuario" t={28} /><p>{t('Indica tu nombre para ver tus actividades.')}</p><button className="prim" onClick={onNombre}><Ico n="usuario" /> {t('Indicar mi nombre')}</button></div></div>
  );
  const r = resumenMias(lista, quien, hoy, normaliza), esYo = normaliza(quien) === normaliza(usuario);
  const cab = <div className="m-quien"><Ico n="usuario" t={20} /><b>{quien}</b>{esYo && <span className="nd">{t('(tú)')}</span>}</div>;
  if (!r.mias.length) return (
    <div className="mias">{cab}<div className="vacio">{tx('No hay actividades asignadas a {q}{f}.', { q: <b>{quien}</b>, f: lista.length < doc.actividades.length ? t(' con los filtros actuales') : '' })}
      <div className="nd" style={{ marginTop: 6 }}>{t('El responsable de cada actividad debe escribirse igual que el nombre. Puedes elegir otra persona en "Ver actividades de".')}</div></div></div>
  );
  const mover = (id: number, e: Estado) => {
    const a = doc.actividades.find(x => x.id === id);
    if (!a || !edicion) return;
    const pend = pendientesAlMover(doc.actividades, a, e);
    if (pend.length && !window.confirm(textoDeps(a, pend, e))) return;
    edicion.editar(d => ({ ...d, actividades: d.actividades.map(x => (x.id === id ? conEstado(x, e) : x)) }));
  };
  const mh = misHitos(doc, quien, hoy);
  const tile = (n: string | number, l: string, c = '') => <div className={`m-tile ${c}`}><b>{n}</b><span>{l}</span></div>;
  const tarjeta = (a: Actividad) => (
    <TarjetaK key={a.id} a={a} doc={doc} tagNeg mostrarEstado rapidas editable={ed} abrible={!ed && !!abrirProyecto} nov={novIds?.[a.id]} fav={favs.has(a.id)}
      onFav={() => onFav(a.id)} acc={acc} sel={sel} onAbrir={() => onEditar(a.id)} onMover={mover} />);
  const alternar = (k: string) => setAbiertos(s => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <div className="mias">
      <div className="m-cab">{cab}<div className="m-tiles">
        {tile(r.porHacer, t('Por hacer'))}{tile(r.enProgreso, t('En progreso'), 'amar')}{tile(r.vencidas, t('Vencidas'), r.vencidas ? 'rojo' : '')}{tile(r.vencenSemana, t('Vencen esta semana'), 'azul')}
        {tile(`${r.horas} h`, t('Esfuerzo máx. por hacer'))}{tile(r.medibles ? `${Math.round(r.terminadas * 100 / r.medibles)}%` : '—', t('Terminadas ({a} de {b})', { a: r.terminadas, b: r.medibles }), 'verde')}
      </div>
      {colores && r.abiertas.length > 0 && (() => {
        // Portafolio: cuántas abiertas tiene la persona en cada proyecto (y cuántas vencidas)
        const por = new Map<string, { n: number; v: number }>();
        for (const a of r.abiertas) { const pn = partesNegocio(a.negocio).proyecto, x = por.get(pn) ?? { n: 0, v: 0 }; x.n++; if (vencida(a, hoy)) x.v++; por.set(pn, x); }
        return <div className="pf-ley m-proys" role="group" aria-label={t('Por proyecto')}><span>{t('Por proyecto')}:</span>{[...por].sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([pn, x]) => (
          <span key={pn} className={`pf-etq ${claseColor(colores, pn)}`} title={t('{n} {n|actividad|actividades} en {p}', { n: x.n, p: pn })}><i className="pf-pt" />{pn} <b>{x.n}</b>{x.v > 0 && <span className="es-rojo"> · {t('{n} {n|vencida|vencidas}', { n: x.v })}</span>}</span>))}</div>;
      })()}
      </div>
      {!r.abiertas.length && <div className="m-libre"><Ico n="check" t={22} /> <b>{t('¡Nada pendiente!')}</b> {t('No tienes actividades abiertas')}{lista.length < doc.actividades.length ? t(' con los filtros actuales') : ''}.</div>}
      {!!mh.length && (
        <section className="m-sec mh" style={{ '--k': 'var(--accent)' } as React.CSSProperties}>
          <h3 className={`m-tit ${abiertos.has('hitos') ? 'cerrado' : ''}`} onClick={() => alternar('hitos')}>
            <span className="flecha">▾</span><span className="m-ic"><Ico n="bandera" t={17} /></span>{esYo ? t('Mis hitos') : t('Hitos de {q}', { q: quien })}<span className="m-n">{mh.length}</span></h3>
          {!abiertos.has('hitos') && <div className="mh-lista">{mh.map(({ h, info, mias, pendientes }) => (
            <div key={h.id} className="mh-it" data-hito={h.id}>
              <button type="button" className="mh-cab" title={h.descripcion || t('Ver el hito')} onClick={() => onHito?.(h.id)}>
                <i className={`hito-punto ${claseHito(h, info.estado)}`} /><b>{h.nombre}</b><EtqProyecto proyecto={proyectoDeHito(h)} /><span className="nd">{fmtTxt(h.fecha)}</span><span className={`mh-est ${COLOR_HITO[info.estado]}`} title={info.detalle}>{t(info.estado)}</span></button>
              <div className="nd">{pendientes.length ? t('Te {n|falta|faltan} {n} de {m}', { n: pendientes.length, m: mias.length }) : t('Terminaste tus {m}', { m: mias.length })} · {t('el hito va en {p}%', { p: info.pct })} · {info.detalle}</div>
              {!!pendientes.length && <div className="mh-acts">{pendientes.map(a => <button type="button" key={a.id} title={a.actividad} onClick={() => acc.ir(a.id)}>#{a.id} {nomCorto(a)}</button>)}</div>}
            </div>))}</div>}
        </section>
      )}
      {r.secciones.filter(s => s.items.length).map(s => {
        const cerrado = s.plegada ? !abiertos.has(s.k) : abiertos.has(s.k), { ic, c } = SEC[s.k];
        return (
          <section key={s.k} className="m-sec" style={{ '--k': `var(--c-${c})` } as React.CSSProperties}>
            <h3 className={`m-tit ${cerrado ? 'cerrado' : ''}`} onClick={() => alternar(s.k)}>
              <span className="flecha">▾</span><span className="m-ic"><Ico n={ic} t={17} /></span>{t(s.t)}<span className="m-n">{s.items.length}</span>
              {s.desde && s.hasta && <span className="nd">{s.k === 'sem' ? t('hasta el {f}', { f: fmtCorta(s.hasta) }) : `${fmtCorta(s.desde)} – ${fmtCorta(s.hasta)}`}</span>}
            </h3>
            {!cerrado && (colores
              ? [...s.items.reduce((m, a) => { const pn = partesNegocio(a.negocio).proyecto; return m.set(pn, [...(m.get(pn) ?? []), a]); }, new Map<string, Actividad[]>())]
                .sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([pn, l]) => (
                  <div key={pn} className={`m-proy ${claseColor(colores, pn)}`} data-proyecto={pn}>
                    <h4 className="m-proy-tit"><i className="pf-pt" />{pn}<span className="m-n">{l.length}</span></h4>
                    <div className="m-grid">{[...l].sort((a, b) => partesNegocio(a.negocio).negocio.localeCompare(partesNegocio(b.negocio).negocio, 'es')).map(tarjeta)}</div>
                  </div>))
              : <div className="m-grid">{s.items.map(tarjeta)}</div>)}
          </section>
        );
      })}
      <div className="g-leyenda">{ed
        ? <span className="g-ayuda" style={{ marginLeft: 0 }}><Ico n="lapiz" t={13} /> {t('Usa Iniciar y Terminar para avanzar rápido · clic en una tarjeta para editarla')}</span>
        : <span className="g-ayuda" style={{ marginLeft: 0 }}><Ico n="candado" t={13} /> {t('Toma el archivo para usar Iniciar y Terminar')}</span>}</div>
      <span hidden>{hayFiltros}</span>
    </div>
  );
}
