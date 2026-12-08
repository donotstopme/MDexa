import { useState } from 'react';
import {
  ESTADOS, EST, PRIORIDADES, alternarOrden, colorEtq, colorNegocio, TAMANOS, cerrada, conEstado, medible, metaGrupo, negocioDe, partesNegocio, pendientesAlMover, nomCorto, palabras, vencida,
  type Actividad, type Bloque, type Documento, type Estado, type Novedades, type Orden, type Prioridad, type Tamano, type ClaveOrden, type InfoGrupo,
} from '@mdexa/core';
import { Ico, Estrella } from '../original/iconos';
import { t } from '../estado/idioma';
import { EtqProyecto, NegocioTag, PuntoProyecto, claseColor, useProyectos } from '../estado/proyectos';
import { tituloGrupo } from './titulos';
import type { Acciones, Seleccion } from './acciones';
import { CajaGrupo, CajaSel } from './Cajas';
import { textoDeps } from './mover';
import { BotonImgs, BotonNotas, BotonSubs, ChipEstado, ChipRepite, ChipsDeps, Etqs, Fecha, IcoTam, MarcaNov, Nd, PriBadge, Resaltar, TamBadge, colorEstado, fmtTxt } from '../original/piezas';
import { CampoCombo } from '../componentes/CampoCombo';

export interface Edicion { editar(fn: (d: Documento) => Documento): void }

export interface Props {
  sel?: Seleccion;
  renombrar?(g: string): void;
  doc: Documento; bloques: Bloque[]; texto: string; edicion?: Edicion; novIds?: Novedades['porId'];
  orden: Orden[]; onOrden(o: Orden[]): void; colsOcultas: Set<string>; agrupaPorNegocio: boolean; hayAgrupacion: boolean;
  colapsados: Set<string>; onGrupo(g: string): void; favs: Set<number>; onFav(id: number): void;
  acc: Acciones; onEditar(id: number): void; onDuplicar?(id: number): void; onEliminar(id: number): void; onFiltrarEtq(t: string): void; msgVacio: string;
  /** Portafolio (sólo lectura): botón por fila para abrir el proyecto de la actividad y editarla ahí */
  abrir?(id: number): void;
}

const COLS: [ClaveOrden, string][] = [['negocio', 'Negocio'], ['actividad', 'Actividad'], ['prioridad', 'Prioridad'], ['tamano', 'Tamaño'], ['responsable', 'Responsable'], ['inicio', 'Inicio'], ['fin', 'Fin'], ['estado', 'Estado']];

export function IconoGrupo({ info, doc }: { info: InfoGrupo; doc: Documento }) {
  if (info.icono === 'prioridad') return info.valor ? <PriBadge p={info.valor as Prioridad} corto /> : <span className="g-ico-vacio"><Ico n="prioridad" t={14} /></span>;
  if (info.icono === 'estado') return <i className={`g-punto-est f-${colorEstado(info.valor)}`} />;
  if (info.icono === 'etiqueta') return info.valor ? <i className={`g-punto-est etq-${colorEtq(info.valor, doc.coloresEtq)}`} style={{ background: 'var(--e)' }} /> : <Ico n="etiqueta" t={14} />;
  if (info.icono === 'portafolio') return <PuntoProyecto proyecto={info.valor} titulo={false} />;
  const colorH = info.icono === 'bandera' ? doc.hitos.find(h => String(h.id) === info.valor)?.color : undefined;
  if (colorH) return <i className={`g-punto-est etq-${colorH}`} style={{ background: 'var(--e)' }} />;
  return <Ico n={info.icono} t={15} />;
}

/** Campo de texto que guarda al salir o con Enter; Escape lo deja como estaba. */
function CampoEd({ a, campo, tipo = 'text', onGuardar }: { a: Actividad; campo: 'inicio' | 'fin'; tipo?: string; onGuardar(v: string): void }) {
  const v = a[campo] || '';
  const [txt, setT] = useState(v), [ant, setAnt] = useState(v);
  if (v !== ant) { setAnt(v); setT(v); }
  return <input className={`ed${v ? '' : ' sinvalor'}`} type={tipo} value={txt} placeholder="—" data-id={a.id} data-campo={campo}
    onChange={e => { setT(e.target.value); if (tipo === 'date') onGuardar(e.target.value); }}
    onBlur={() => { if (tipo !== 'date' && txt.trim() !== v) onGuardar(txt.trim()); }}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setT(v); (e.target as HTMLInputElement).blur(); } }} />;
}

export function Lista(p: Props) {
  const { doc, edicion, novIds, colsOcultas } = p;
  const colores = useProyectos();
  const proyDe = (neg: string) => claseColor(colores, partesNegocio(neg).proyecto);
  const pals = [...new Set(palabras(p.texto))];
  const ed = !!edicion;
  const mostrar = (k: string) => !colsOcultas.has(k);
  const agrupaProy = p.bloques.some(b => b.g?.startsWith('proyecto:'));
  const conNeg = !p.agrupaPorNegocio && !agrupaProy && mostrar('negocio');
  const cols = COLS.filter(([k]) => (k === 'negocio' ? conNeg : k === 'actividad' || mostrar(k)));
  const nCols = cols.length + 1 + (ed ? 2 : 0) + (!ed && p.abrir ? 1 : 0);
  const lista = p.bloques.flatMap(b => b.items);
  const personas = [...new Set(doc.actividades.map(a => a.responsable).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

  const cambiar = (a: Actividad, parche: Partial<Actividad>) => edicion?.editar(d => ({ ...d, actividades: d.actividades.map(x => (x.id === a.id ? { ...x, ...parche } : x)) }));
  const guardarCampo = (a: Actividad, campo: 'responsable' | 'inicio' | 'fin', v: string) => {
    if ((a[campo] || '') === v) return;
    const ini = campo === 'inicio' ? v : a.inicio, fin = campo === 'fin' ? v : a.fin;
    if (ini && fin && fin < ini) { window.alert(t('La fecha fin no puede ser anterior a la fecha inicio.')); return; }
    cambiar(a, { [campo]: v });
  };
  const cambiarEstado = (a: Actividad, e: Estado) => {
    const pend = pendientesAlMover(doc.actividades, a, e);
    if (pend.length && !window.confirm(textoDeps(a, pend, e))) return;
    edicion?.editar(d => ({ ...d, actividades: d.actividades.map(x => (x.id === a.id ? conEstado(x, e) : x)) }));
  };

  const fila = (a: Actividad, conNegocio: boolean, tagNegocio = false) => {
    const est = EST(a), color = colorEstado(est), venc = vencida(a), nov = novIds?.[a.id], fav = p.favs.has(a.id);
    const nuevasN = 0;
    return (
      <tr key={a.id} className={`e-${color}${colores ? ` pf-fila ${proyDe(a.negocio)}` : ''}${colorNegocio(a.negocio, doc.coloresNeg) ? ` neg-fila etq-${colorNegocio(a.negocio, doc.coloresNeg)}` : ''}${nov ? ' con-nov' : ''}${p.sel?.ids.has(a.id) ? ' seleccionada' : ''}`} data-id={a.id}>
        {p.sel && <td className="col-sel" data-t={t('Seleccionar')}><CajaSel id={a.id} sel={p.sel} /></td>}
        <td className="col-fav" data-t={t('Favorita')}><button className={`estrella ${fav ? 'on' : ''}`} title={fav ? t('Quitar de mis favoritas') : t('Marcar como favorita (sólo para ti)')} onClick={() => p.onFav(a.id)}><Estrella /></button></td>
        {conNegocio && <td>{a.negocio ? <NegocioTag negocio={a.negocio} color={colorNegocio(a.negocio, doc.coloresNeg)} /> : <Nd />}</td>}
        <td className="txt" data-t="Actividad">
          {colores && !conNegocio && !tagNegocio && <EtqProyecto proyecto={partesNegocio(a.negocio).proyecto} />}<Resaltar texto={a.actividad} pals={pals} /> <MarcaNov nov={nov} />
          <BotonNotas a={a} doc={doc} nuevas={nuevasN} onClick={() => p.acc.notas(a.id)} /><BotonImgs a={a} doc={doc} onClick={() => p.acc.imgs(a.id)} />
          {!(a.subtareas?.length) && <BotonSubs a={a} onClick={el => p.acc.subs(a.id, el)} />}
          {tagNegocio && (colores ? <NegocioTag negocio={a.negocio} clase="tag tag-neg" vacio={t('Sin negocio')} color={colorNegocio(a.negocio, doc.coloresNeg)} /> : <span className={`tag tag-neg${colorNegocio(a.negocio, doc.coloresNeg) ? ` tag-col etq-${colorNegocio(a.negocio, doc.coloresNeg)}` : ''}`}>{negocioDe(a)}</span>)}
          {!!a.subtareas?.length && <BotonSubs a={a} onClick={el => p.acc.subs(a.id, el)} />}
          <ChipRepite a={a} /><ChipsDeps a={a} doc={doc} onIr={p.acc.ir} /><Etqs a={a} doc={doc} onFiltrar={p.onFiltrarEtq} onEditar={ed ? el => p.acc.etq(a.id, el) : undefined} />
        </td>
        {mostrar('prioridad') && <td data-t={t('Prioridad')}>{ed
          ? <div className="celda-tam"><PriBadge p={a.prioridad} corto /><select className="ed" title={a.prioridad ? t('Prioridad {p}', { p: t(a.prioridad) }) : t('Sin prioridad')} value={a.prioridad} onChange={e => cambiar(a, { prioridad: e.target.value as Prioridad | '' })}>
            <option value="">—</option>{Object.keys(PRIORIDADES).map(x => <option key={x} value={x}>{t(x)}</option>)}</select></div>
          : <PriBadge p={a.prioridad} />}</td>}
        {mostrar('tamano') && <td data-t={t('Tamaño')}>{ed
          ? <div className="celda-tam">{a.tamano && <span className={`tam tam-${a.tamano}`} title={t(TAMANOS[a.tamano].txt)}><IcoTam t={a.tamano} /></span>}
            <select className="ed" title={a.tamano ? t(TAMANOS[a.tamano].txt) : t('Sin tamaño')} value={a.tamano} onChange={e => cambiar(a, { tamano: e.target.value as Tamano | '' })}>
              <option value="">—</option>{Object.keys(TAMANOS).map(x => <option key={x}>{x}</option>)}</select>{a.tamano === 'XL' && <span className="tam tam-XL" title={t('Debería partirse')}>⚠</span>}</div>
          : <TamBadge t={a.tamano} />}</td>}
        {mostrar('responsable') && <td data-t={t('Responsable')}>{ed ? <CampoCombo campo="responsable" id={a.id} valor={a.responsable} opciones={personas} onGuardar={v => guardarCampo(a, 'responsable', v)} /> : a.responsable || <Nd />}</td>}
        {mostrar('inicio') && <td data-t={t('Inicio')}>{ed ? <CampoEd a={a} campo="inicio" tipo="date" onGuardar={v => guardarCampo(a, 'inicio', v)} /> : <Fecha d={a.inicio} />}</td>}
        {mostrar('fin') && <td data-t={t('Fin')}>{ed ? <CampoEd a={a} campo="fin" tipo="date" onGuardar={v => guardarCampo(a, 'fin', v)} /> : <Fecha d={a.fin} />}</td>}
        {mostrar('estado') && <td data-t={t('Estado')}><div className="celda-est">
          {ed ? <select className={`ed est es-${color}`} value={est} onChange={e => cambiarEstado(a, e.target.value as Estado)}>{ESTADOS.map(e => <option key={e} value={e}>{t(e)}</option>)}</select> : <ChipEstado e={est} />}
          {venc && <span className="chip venc" title={t('La fecha fin ya pasó')}>{t('Vencida')}</span>}
          {a.terminada && <span className="term">✓ {fmtTxt(a.terminada)}</span>}</div></td>}
        {!ed && p.abrir && <td className="acc"><button className="ico-btn" title={t('Abrir proyecto')} aria-label={t('Abrir proyecto')} onClick={() => p.abrir!(a.id)}><Ico n="carpeta" /></button></td>}
        {ed && <td className="acc"><button className="ico-btn" title={t('Editar')} aria-label={t('Editar')} onClick={() => p.onEditar(a.id)}><Ico n="lapiz" /></button>
          <button className="ico-btn" title={t('Duplicar')} aria-label={t('Duplicar')} onClick={() => p.onDuplicar?.(a.id)}><Ico n="copiar" /></button>
          <button className="ico-btn peligro" title={t('Eliminar')} aria-label={t('Eliminar')} onClick={() => p.onEliminar(a.id)}><Ico n="basura" /></button></td>}
      </tr>
    );
  };

  return (
    <div id="vistaLista">
      <table>
        <thead><tr>
          {p.sel && <th className="col-sel"><CajaGrupo ids={lista.map(a => a.id)} sel={p.sel} todo /></th>}
          <th className="col-fav" title={t('Mis favoritas')}><span className="estrella" style={{ color: 'var(--muted)', cursor: 'default' }}><Estrella /></span></th>
          {cols.map(([k, nom]) => {
            const i = p.orden.findIndex(o => o.k === k);
            return <th key={k} data-k={k} title={t('Clic: ordenar · Mayús+clic: añadir otro criterio de orden')} onClick={e => p.onOrden(alternarOrden(p.orden, k, e.shiftKey))}>{t(nom)}{i >= 0 ? (p.orden[i].asc ? ' ↑' : ' ↓') : ''}{i >= 0 && p.orden.length > 1 && <sup className="ord-n">{i + 1}</sup>}</th>;
          })}
          {(ed || p.abrir) && <th />}
        </tr></thead>
        <tbody id="tabla">
          {!lista.length && <tr><td colSpan={nCols} className="vacio">{p.msgVacio}</td></tr>}
          {p.bloques.map(b => {
            if (b.g === null) return b.items.map(a => fila(a, conNeg));
            const cerrado = p.colapsados.has(b.g), proy = b.g.startsWith('proyecto:');
            const colorDeGrupo = (x: Bloque, sb: boolean) => (sb ? colorNegocio(x.items[0]?.negocio ?? '', doc.coloresNeg) : x.info?.icono === 'tienda' ? colorNegocio(x.info.valor, doc.coloresNeg) : null);
            const cab = (x: Bloque, sub: boolean) => {
              const cer = p.colapsados.has(x.g!), mm = metaGrupo(x.items), med = x.items.filter(a => medible(a)).length;
              return (
                <tr key={'g' + x.g} className={`grupo ${x.g === '__fav' ? 'g-fav' : ''}${colorDeGrupo(x, sub) ? ` neg-grupo etq-${colorDeGrupo(x, sub)}` : ''} ${sub ? `g-sub ${claseColor(colores, partesNegocio(x.items[0]?.negocio ?? '').proyecto)}` : proy ? `g-proy ${claseColor(colores, x.info?.valor ?? '')}` : ''} ${cer ? 'cerrado' : ''}`} data-g={x.g!} onClick={() => p.onGrupo(x.g!)}><td colSpan={nCols}>
                  {p.sel && <CajaGrupo ids={x.items.map(a => a.id)} sel={p.sel} />}<span className="flecha">▾</span>{x.g === '__fav' ? <span className="ico-fav"><Estrella relleno /></span> : x.info && (sub ? <Ico n="tienda" t={14} /> : <IconoGrupo info={x.info} doc={doc} />)}{proy && !sub ? <> <span className="g-nomp">{tituloGrupo(x)}</span></> : tituloGrupo(x)}
                  {' '}{p.renombrar && x.g !== '__fav' && <button className="ico-btn g-ren" title={t('Nombre y color del negocio')} aria-label={t('Administrar negocios')} onClick={e => { e.stopPropagation(); p.renombrar!(x.g!); }}><Ico n="lapiz" t={13} /></button>}{' '}
                  <span className="meta">{t('{n} {n|actividad|actividades} · {h} {h|terminada|terminadas}', { n: mm.total, h: mm.hechas })}
                    {mm.venc > 0 && <> · <span className="es-rojo">{t('{n} {n|vencida|vencidas}', { n: mm.venc })}</span></>}{!sub && proy && med > 0 && <> · {Math.round(mm.hechas * 100 / med)}%</>}{x.g === '__fav' && t(' · sólo las ves tú')}</span>
                </td></tr>
              );
            };
            if (proy && b.sub) return [cab(b, false), ...(cerrado ? [] : b.sub.flatMap(sb => [cab(sb, true), ...(p.colapsados.has(sb.g!) ? [] : sb.items.map(a => fila(a, false)))]))];
            return [cab(b, false), ...(cerrado ? [] : b.items.map(a => fila(a, conNeg, b.g === '__fav' && !p.agrupaPorNegocio)))];
          })}
        </tbody>
      </table>
    </div>
  );
}
export { cerrada };

/** Icono de encabezado de un bloque (para Lista, Tablero y Línea de tiempo) */
export function IconoBloque({ b, doc }: { b: Bloque; doc: Documento }) {
  if (b.g === '__fav') return <span className="ico-fav"><Estrella relleno /></span>;
  return b.info ? <IconoGrupo info={b.info} doc={doc} /> : <Ico n="tienda" t={15} />;
}
