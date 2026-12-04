import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SEPARADOR_PORTAFOLIO, asignarColores, elegidosPorNombre, claveGrupoRecientes, filasVisibles, teclaArbol, type ArbolSelector, type NodoPortafolio, type NodoProyecto } from '@mdexa/core';
import { t, useIdioma } from '../estado/idioma';
import { Ico } from '../original/iconos';
import { claseColor } from '../estado/proyectos';
import { PopFlotante } from './PopFlotante';

export interface PropsSelector {
  arbol: ArbolSelector;
  /** Colores elegidos por la persona en cada portafolio (id → ref → índice de la paleta); lo demás es automático */
  elegidos?(portafolioId: string): Record<string, number> | undefined;
  /** El botón (de la cabecera o el flotante) al que se ancla el panel */
  ancla: HTMLElement;
  /** Se están leyendo los proyectos de algún portafolio */
  cargando: boolean;
  /** Este navegador puede elegir archivos y carpetas (portafolios) */
  disponible: boolean;
  onCerrar(): void;
  onPortafolio(id: string): void;
  onProyecto(portafolio: string, ref: string): void;
  onReciente(indice: number): void;
  onNuevo(): void;
  onImportar?(): void;
  onAbrirCompartido?(): void;
  onAbrir(): void;
}

const textoCandado = (p: NodoProyecto) => p.candado.estado === 'mio' ? t('lo tienes tú') : p.candado.estado === 'otro' ? t('lo edita {u}', { u: p.candado.persona }) : t('libre');
const textoAviso = (p: NodoPortafolio) => {
  const sin = p.avisos.filter(a => a.estado === 'permiso'), falta = p.avisos.filter(a => a.estado === 'falta'), rec = p.avisos.filter(a => a.estado === 'reconectar');
  const lista = (l: typeof p.avisos) => l.map(a => a.origen).join(', ');
  return [sin.length ? t('Permiso pendiente: {l}. Abre el portafolio para reconfirmarlo.', { l: lista(sin) }) : '', falta.length ? t('No se encuentra o no se alcanza: {l}', { l: lista(falta) }) : '', rec.length ? t('Por reconectar en este equipo: {l}. Abre el portafolio para elegirlos.', { l: lista(rec) }) : ''].filter(Boolean).join(' ');
};

/**
 * Árbol «Portafolio > Proyectos» (y «Recientes») que se abre desde el título de la cabecera. Teclado como el patrón
 * `tree` de WAI-ARIA: flechas para moverse, izquierda y derecha para plegar y desplegar, Enter para elegir, Escape para cerrar.
 */
export function SelectorProyecto(p: PropsSelector) {
  useIdioma();
  const { arbol } = p;
  const [plegados, setPlegados] = useState<ReadonlySet<string>>(new Set());
  const filas = useMemo(() => filasVisibles(arbol, plegados), [arbol, plegados]);
  const [foco, setFoco] = useState(() => arbol.actual || filas[0]?.clave || '');
  const lista = useRef<HTMLUListElement>(null);
  const enfocar = useRef(true);
  const nodos = useMemo(() => {
    const m = new Map<string, { p?: NodoPortafolio; y?: NodoProyecto; r?: ArbolSelector['recientes'][number] }>();
    for (const x of arbol.portafolios) { m.set(x.clave, { p: x }); for (const y of x.proyectos) m.set(y.id, { y }); }
    for (const r of arbol.recientes) m.set(r.clave, { r });
    return m;
  }, [arbol]);
  // al abrir, el foco va a lo que está abierto; si el foco quedó en algo que se plegó, sube a su padre
  useEffect(() => { if (filas.length && !filas.some(f => f.clave === foco)) { enfocar.current = true; setFoco((filas.find(f => f.clave === arbol.actual) ?? filas[0]!).clave); } }, [filas, foco, arbol.actual]);
  useLayoutEffect(() => {
    if (!enfocar.current) return;
    const i = filas.findIndex(f => f.clave === foco);
    const el = lista.current?.querySelector<HTMLElement>(`[data-i="${i}"]`);
    el?.focus({ preventScroll: true }); el?.scrollIntoView?.({ block: 'nearest' });
  }, [foco, filas]);
  // si el botón de anclaje desaparece (el flotante al volver arriba), no queda el panel suelto
  useEffect(() => {
    const id = setInterval(() => { if (!p.ancla.isConnected) p.onCerrar(); }, 250);
    return () => clearInterval(id);
  }, [p.ancla, p.onCerrar]);

  const plegar = (clave: string, plegado: boolean) => setPlegados(s => { const n = new Set(s); if (plegado) n.add(clave); else n.delete(clave); return n; });
  const elegir = (clave: string) => {
    const n = nodos.get(clave); if (!n) return;
    if (n.p) { p.onCerrar(); p.onPortafolio(n.p.id); }
    else if (n.y) {
      if (n.y.error) return;
      const dueño = arbol.portafolios.find(x => x.proyectos.includes(n.y!))!;
      p.onCerrar(); if (!n.y.actual) p.onProyecto(dueño.id, n.y.ref);
    } else if (n.r) { p.onCerrar(); if (!n.r.actual) p.onReciente(n.r.indice); }
    else plegar(clave, !plegados.has(clave));   // el grupo «Recientes»
  };
  const tecla = (ev: React.KeyboardEvent) => {
    const a = teclaArbol(filas, foco, ev.key, plegados);
    if (!a) return;
    ev.preventDefault(); ev.stopPropagation();
    enfocar.current = true;
    if (a.cerrar) { cerrarPop(); return; }
    if (a.foco) setFoco(a.foco);
    if (a.plegar) plegar(a.plegar.clave, a.plegar.plegado);
    if (a.elegir) elegir(a.elegir);
  };

  /** Con Escape el foco vuelve al botón; con un clic fuera no se le quita al lugar donde hiciste clic */
  const cerrarPop = () => { const teclado = (window.event as Event | undefined)?.type === 'keydown'; p.onCerrar(); if (teclado) p.ancla.focus?.(); };
  const hayAlgo = arbol.portafolios.length > 0 || arbol.recientes.length > 0;
  const fila = (clave: string, i: number, nivel: 1 | 2, plegable: boolean, actual: boolean, hijos: React.ReactNode, extra: { disabled?: boolean; titulo?: string; clase?: string } = {}) => (
    <li key={clave} role="treeitem" data-i={i} aria-level={nivel} aria-selected={actual} aria-expanded={plegable ? !plegados.has(clave) : undefined} aria-disabled={extra.disabled || undefined}
      tabIndex={foco === clave ? 0 : -1} title={extra.titulo} className={`sel-fila n${nivel} ${actual ? 'actual' : ''} ${extra.clase ?? ''}`}
      onClick={() => { enfocar.current = true; setFoco(clave); elegir(clave); }} onFocus={() => { if (foco !== clave) { enfocar.current = false; setFoco(clave); } }}>
      {hijos}
    </li>
  );
  const flecha = (clave: string, activa: boolean) => activa
    ? <span className="sel-flecha" aria-hidden="true" onClick={ev => { ev.stopPropagation(); plegar(clave, !plegados.has(clave)); }}>{plegados.has(clave) ? '▸' : '▾'}</span>
    : <span className="sel-flecha vacio" aria-hidden="true" />;

  let i = 0;
  const filasUI: React.ReactNode[] = [];
  for (const x of arbol.portafolios) {
    filasUI.push(fila(x.clave, i++, 1, x.proyectos.length > 0, x.actual, <>
      {flecha(x.clave, x.proyectos.length > 0)}<Ico n="portafolio" t={15} /><span className="sel-nom">{x.nombre}</span>
      <span className="sel-cuenta" title={t('{n} {n|proyecto|proyectos}', { n: x.cuenta })}>{x.sinLeer && p.cargando ? '…' : x.cuenta}</span>
      {x.avisos.length > 0 && <span className="sel-aviso" title={textoAviso(x)}><Ico n="alerta" t={13} /> {x.avisos.some(a => a.estado === 'permiso') ? t('Permiso pendiente') : x.avisos.some(a => a.estado === 'reconectar') ? t('Por reconectar') : t('No se encuentra')}</span>}
      {x.actual && <span className="sel-marca">{t('abierto')}</span>}
    </>, { titulo: textoAviso(x) || undefined }));
    // cada portafolio colorea sus proyectos igual que cuando lo abres (mismos nombres, misma asignación)
    const nom = (y: { nombre: string }) => y.nombre.split(SEPARADOR_PORTAFOLIO).join(' - ');
    const colores = asignarColores(x.proyectos.map(nom), elegidosPorNombre(x.proyectos.map(y => [y.ref, nom(y)] as [string, string]), p.elegidos?.(x.id)));
    if (!plegados.has(x.clave)) for (const y of x.proyectos) {
      filasUI.push(fila(y.id, i++, 2, false, y.actual, <>
        <i className={`pf-pt ${claseColor(colores, y.nombre.split(SEPARADOR_PORTAFOLIO).join(' - '))}`} aria-hidden="true" /><Ico n="archivo" t={14} /><span className="sel-nom">{y.nombre}</span>
        {y.error ? <span className="sel-aviso"><Ico n="alerta" t={13} /> {t('no válido')}</span>
          : <span className={`sel-llave ${y.candado.estado}`}>{y.candado.estado !== 'libre' && <Ico n="candado" t={12} />}{textoCandado(y)}</span>}
        {y.actual && <span className="sel-marca">{t('abierto')}</span>}
      </>, { disabled: y.error, titulo: y.error ? t('No parece un archivo de MDexa.') : y.archivo + (y.candado.estado === 'otro' ? ' · ' + t('lo edita {u}', { u: y.candado.persona }) : '') }));
    }
  }
  if (arbol.recientes.length) {
    filasUI.push(fila(claveGrupoRecientes, i++, 1, true, false, <>{flecha(claveGrupoRecientes, true)}<Ico n="reloj" t={15} /><span className="sel-nom">{t('Recientes')}</span><span className="sel-cuenta">{arbol.recientes.length}</span></>));
    if (!plegados.has(claveGrupoRecientes)) for (const r of arbol.recientes)
      filasUI.push(fila(r.clave, i++, 2, false, r.actual, <><Ico n="archivo" t={14} /><span className="sel-nom">{r.titulo}</span><span className="sel-llave libre">{r.archivo}</span>{r.actual && <span className="sel-marca">{t('abierto')}</span>}</>, { titulo: r.archivo }));
  }
  return (
    <PopFlotante ancla={p.ancla} className="sel-pop" onCerrar={cerrarPop} etiqueta="Cambiar de proyecto o portafolio">
      {hayAlgo
        ? <ul ref={lista} role="tree" aria-label={t('Portafolios y proyectos')} className="sel-arbol" onKeyDown={tecla}>{filasUI}</ul>
        : <p className="sel-vacio nd">{t('Aquí aparecerán tus portafolios y los archivos que abras.')}</p>}
      {p.cargando && <div className="sel-leyendo nd" role="status">{t('Leyendo…')}</div>}
      {!p.disponible && <p className="sel-nota nd">{t('Los portafolios necesitan Chrome o Edge: este navegador no permite elegir archivos ni carpetas del equipo')}</p>}
      <div className="sel-pie">
        <button type="button" disabled={!p.disponible} onClick={() => { p.onCerrar(); p.onNuevo(); }}><Ico n="mas" t={15} /> {t('Nuevo portafolio…')}</button>
        {p.onImportar && <button type="button" onClick={() => { p.onCerrar(); p.onImportar!(); }}><Ico n="subir" t={15} /> {t('Importar portafolio…')}</button>}
        {p.onAbrirCompartido && <button type="button" onClick={() => { p.onCerrar(); p.onAbrirCompartido!(); }}><Ico n="cadena" t={15} /> {t('Abrir portafolio compartido…')}</button>}
        <button type="button" onClick={() => { p.onCerrar(); p.onAbrir(); }}><Ico n="carpeta" t={15} /> {t('Abrir .md…')}</button>
      </div>
    </PopFlotante>
  );
}
