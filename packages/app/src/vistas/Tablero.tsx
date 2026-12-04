import { useState } from 'react';
import {
  ESTADOS, EST, aplicarSoltar, colorNegocio, medible, metaGrupo, nomCorto, palabras, pendientesAlMover, valorDeGrupo, type Actividad, type Agrupar, type Bloque, type Documento, type Estado, type Novedades,
} from '@mdexa/core';
import { Estrella, Ico } from '../original/iconos';
import { colorEstado } from '../original/piezas';
import type { Edicion } from './Lista';
import type { Acciones, Seleccion } from './acciones';
import { CajaGrupo } from './Cajas';
import { TarjetaK } from './TarjetaK';
import { textoDeps } from './mover';
import { tituloGrupo } from './titulos';
import { t, useIdioma } from '../estado/idioma';
import { claseColor, useProyectos } from '../estado/proyectos';

const AYUDA: Record<string, string> = { negocio: '; a otro carril para cambiarla de negocio', responsable: '; a otro carril para cambiar el responsable', prioridad: '; a otro carril para cambiar la prioridad' };

export interface PropsTablero {
  sel?: Seleccion;
  renombrar?(g: string): void;
  doc: Documento; bloques: Bloque[]; texto: string; agrupar: Agrupar; ocultaBacklog: boolean; edicion?: Edicion; novIds?: Novedades['porId'];
  colapsados: Set<string>; onGrupo(g: string): void; favs: Set<number>; onFav(id: number): void; acc: Acciones; onEditar(id: number): void; /** Portafolio: el clic en una tarjeta abre su proyecto */ abrirProyecto?: boolean;
  aviso?(m: string): void; msgVacio: string; icono(b: Bloque): React.ReactNode;
}

export function Tablero(p: PropsTablero) {
  useIdioma();
  const colores = useProyectos();
  const { doc, edicion, ocultaBacklog } = p;
  const [arr, setArr] = useState<number | null>(null);
  const [sobre, setSobre] = useState('');
  const pals = [...new Set(palabras(p.texto))], lista = p.bloques.flatMap(b => b.items), ed = !!edicion;
  if (!lista.length) return <div className="kanban"><div className="vacio">{p.msgVacio}</div></div>;
  const COLS = ESTADOS.filter(e => !(ocultaBacklog && e === 'Backlog'));
  const tot = (e: Estado) => lista.filter(a => EST(a) === e).length;

  const confirmarDeps = (a: Actividad, nuevo: Estado) => {
    const pend = pendientesAlMover(doc.actividades, a, nuevo);
    return !pend.length || window.confirm(textoDeps(a, pend, nuevo));
  };
  const soltar = (estado: Estado, g: string) => {
    const a = doc.actividades.find(x => x.id === arr);
    setArr(null); setSobre('');
    if (!a || !edicion) return;
    const r = aplicarSoltar(a, estado, g || null, p.agrupar, new Date(), p.doc.hitos);
    if (r.rechazo) p.aviso?.(r.rechazo);
    if (!r.cambios.length) return;
    if (EST(a) !== estado && !confirmarDeps(a, estado)) return;
    edicion.editar(d => ({ ...d, actividades: d.actividades.map(x => (x.id === a.id ? r.a : x)) }));
    p.aviso?.(`${nomCorto(a)} → ${r.cambios.join(' · ')}`);
  };
  const mover = (id: number, e: Estado) => {
    const a = doc.actividades.find(x => x.id === id);
    if (!a || !confirmarDeps(a, e)) return;
    const r = aplicarSoltar(a, e, null, '');
    edicion?.editar(d => ({ ...d, actividades: d.actividades.map(x => (x.id === id ? r.a : x)) }));
  };
  const tarjeta = (a: Actividad, tagNeg: boolean) => (
    <TarjetaK key={a.id} a={a} doc={doc} tagNeg={tagNeg} editable={ed} abrible={!ed && !!p.abrirProyecto} arrastrable={ed} pals={pals} nov={p.novIds?.[a.id]} fav={p.favs.has(a.id)}
      onFav={() => p.onFav(a.id)} acc={p.acc} onAbrir={() => p.onEditar(a.id)} onMover={mover} sel={p.sel} onArrastrar={setArr} onSoltar={() => { setArr(null); setSobre(''); }} />
  );

  return (
    <div id="kanban" className={`kanban ${ed ? 'editable' : ''} ${arr !== null ? 'soltando' : ''}`} style={{ '--kcols': COLS.length } as React.CSSProperties}>
      <div className="k-cab">{COLS.map(e => <div key={e} className="k-col-cab" style={{ '--k': `var(--c-${colorEstado(e)})` } as React.CSSProperties}><i /><span className={`es-${colorEstado(e)}`}>{t(e)}</span><b>{tot(e)}</b></div>)}</div>
      {p.bloques.map(b => {
        const cerrado = b.g !== null && p.colapsados.has(b.g), fav = b.g === '__fav', m = metaGrupo(b.items), proy = !!b.g?.startsWith('proyecto:'), med = b.items.filter(a => medible(a)).length;
        return (
          <section key={b.g ?? ''} className={`k-carril ${proy ? claseColor(colores, b.info?.valor ?? '') : ''} ${cerrado ? 'cerrado' : ''}`} data-g={b.g ?? ''}>
            {b.g !== null && (
              <div className={`k-carril-cab ${fav ? 'g-fav' : ''} ${proy ? 'g-proy' : ''}${b.info?.icono === 'tienda' && colorNegocio(b.info.valor, doc.coloresNeg) ? ` neg-grupo etq-${colorNegocio(b.info.valor, doc.coloresNeg)}` : ''} ${cerrado ? 'cerrado' : ''}`} data-g={b.g} onClick={() => p.onGrupo(b.g!)}>
                <CajaGrupo ids={b.items.map(a => a.id)} sel={p.sel} /><span className="flecha">▾</span>{p.icono(b)}<b>{tituloGrupo(b)}</b>{p.renombrar && !fav && <button className="ico-btn g-ren" title={t('Nombre y color del negocio')} aria-label={t('Administrar negocios')} onClick={e => { e.stopPropagation(); p.renombrar!(b.g!); }}><Ico n="lapiz" t={13} /></button>}
                <span className="meta">{t('{n} {n|actividad|actividades} · {h} {h|terminada|terminadas}', { n: m.total, h: m.hechas })}{m.venc > 0 && <> · <span className="es-rojo">{t('{n} {n|vencida|vencidas}', { n: m.venc })}</span></>}{proy && med > 0 && <> · {Math.round(m.hechas * 100 / med)}%</>}{fav && t(' · sólo las ves tú')}</span>
              </div>
            )}
            {!cerrado && (
              <div className="k-celdas">{COLS.map(e => {
                const items = b.items.filter(a => EST(a) === e), clave = `${b.g ?? ''}|${e}`;
                return (
                  <div key={e} className={`k-celda ${sobre === clave ? 'sobre' : ''}`} data-estado={e} data-g={b.g ?? ''} style={{ '--k': `var(--c-${colorEstado(e)})` } as React.CSSProperties}
                    onDragOver={ev => { if (arr !== null) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; setSobre(clave); } }}
                    onDragLeave={ev => { if (!(ev.currentTarget as HTMLElement).contains(ev.relatedTarget as Node)) setSobre(s => (s === clave ? '' : s)); }}
                    onDrop={ev => { ev.preventDefault(); soltar(e, b.g ?? ''); }}>
                    <div className={`k-celda-tit es-${colorEstado(e)}`}>{t(e)} · {items.length}</div>
                    {items.length ? items.map(a => tarjeta(a, b.g === null || fav || p.agrupar !== 'negocio')) : <div className="k-vacia">{ed ? t('Suelta aquí') : t('Sin actividades')}</div>}
                  </div>
                );
              })}</div>
            )}
          </section>
        );
      })}
      <div className="g-leyenda">{ed
        ? <span className="g-ayuda" style={{ marginLeft: 0 }}><Ico n="lapiz" t={13} /> {t('Arrastra una tarjeta a otra columna para cambiar su estado')}{AYUDA[p.agrupar] ? t(AYUDA[p.agrupar]) : ''}{t(' · Usa Iniciar y Terminar para avanzar rápido · clic en una tarjeta para editarla')}</span>
        : <span className="g-ayuda" style={{ marginLeft: 0 }}><Ico n="candado" t={13} /> {t('Toma el archivo para mover las tarjetas')}</span>}</div>
    </div>
  );
}
export { Estrella, valorDeGrupo };
