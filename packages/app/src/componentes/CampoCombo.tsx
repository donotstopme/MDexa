import { useLayoutEffect, useRef, useState } from 'react';
import { colorAutor, iniciales } from '@mdexa/core';
import { t } from '../estado/idioma';

const llano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Opciones que se ofrecen: todas mientras no se teclee; al teclear, las que contienen lo escrito (sin acentos) */
export const filtrarOpciones = (opciones: string[], texto: string, tecleado: boolean) =>
  (tecleado && texto.trim() ? opciones.filter(p => llano(p).includes(llano(texto.trim()))) : opciones);

type Props = {
  valor: string; opciones: string[];
  /** Responsable pinta el avatar de cada persona; negocio no */
  campo: 'responsable' | 'negocio';
} & (
  /** En la fila de la Lista: guarda al salir, con Enter o al elegir; Escape lo deja como estaba */
  | { id: number; onGuardar(v: string): void; onChange?: undefined; placeholder?: undefined }
  /** En un formulario: avisa en cada cambio y guardar es cosa del formulario; Escape y Enter cierran primero la lista */
  | { onChange(v: string): void; placeholder?: string; id?: undefined; onGuardar?: undefined }
);

/**
 * Combo de responsable o de negocio: se elige de la lista o se teclea uno nuevo.
 * No usa <datalist> porque éste sólo ofrece lo que coincide con el nombre ya escrito.
 */
export function CampoCombo({ id, valor, opciones, campo, onGuardar, onChange, placeholder }: Props) {
  const enForm = !!onChange, persona = campo === 'responsable';
  const [txt, setT] = useState(valor), [ant, setAnt] = useState(valor);
  const [abierto, setAbierto] = useState(false), [tecleado, setTecleado] = useState(false), [sel, setSel] = useState(-1);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const inp = useRef<HTMLInputElement>(null), lista = useRef<HTMLDivElement>(null), actual = useRef(valor);
  if (valor !== ant) { setAnt(valor); setT(valor); actual.current = valor; }
  const ops = abierto ? filtrarOpciones(opciones, txt, tecleado) : [];

  // Va fija en la ventana (la tabla puede recortarla) y se abre hacia arriba si abajo no cabe
  useLayoutEffect(() => {
    if (!abierto) return;
    const colocar = () => {
      const r = inp.current?.getBoundingClientRect(); if (!r) return;
      const ancho = Math.max(r.width, 200), abajo = innerHeight - r.bottom - 12, arriba = r.top - 12;
      const sube = abajo < 220 && arriba > abajo;
      setPos({ position: 'fixed', left: Math.max(8, Math.min(r.left, innerWidth - ancho - 8)), right: 'auto', width: ancho, maxHeight: Math.min(260, sube ? arriba : abajo), ...(sube ? { top: 'auto', bottom: innerHeight - r.top + 4 } : { top: r.bottom + 4, bottom: 'auto' }) });
    };
    colocar();
    addEventListener('scroll', colocar, true); addEventListener('resize', colocar);
    return () => { removeEventListener('scroll', colocar, true); removeEventListener('resize', colocar); };
  }, [abierto]);
  useLayoutEffect(() => { lista.current?.querySelector('.sel')?.scrollIntoView?.({ block: 'nearest' }); }, [sel]);

  const abrir = () => { if (abierto) return; setAbierto(true); setTecleado(false); setSel(opciones.indexOf(actual.current)); };
  const poner = (v: string) => { actual.current = v; setT(v); onChange?.(v); };
  const salir = () => inp.current?.blur();
  const elegir = (p: string) => { poner(p); if (enForm) setAbierto(false); else salir(); };

  return <>
    <input ref={inp} className={enForm ? undefined : `ed${valor ? '' : ' sinvalor'}`} type="text" role="combobox" aria-expanded={abierto} aria-label={t(persona ? 'Responsable' : 'Negocio')} autoComplete="off"
      value={txt} placeholder={enForm ? placeholder : '—'} data-id={id} data-campo={campo}
      onFocus={e => { e.target.select(); abrir(); }} onClick={abrir}
      onChange={e => { poner(e.target.value); setAbierto(true); setTecleado(true); setSel(-1); }}
      onBlur={() => { setAbierto(false); const v = actual.current.trim(); if (onGuardar && v !== valor) { setT(valor); actual.current = valor; onGuardar(v); } }}
      onKeyDown={e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!abierto) return abrir();
          if (ops.length) setSel(sel < 0 ? (e.key === 'ArrowDown' ? 0 : ops.length - 1) : (sel + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length);
        } else if (e.key === 'Enter') {
          const p = ops[sel];
          // En el formulario, Enter sin lista abierta (o con Ctrl/Cmd) sigue su camino: guarda la actividad
          if (enForm && (e.ctrlKey || e.metaKey || !abierto || (!p && !tecleado))) return;
          e.preventDefault(); e.stopPropagation();
          if (p) elegir(p); else if (enForm) setAbierto(false); else salir();
        } else if (e.key === 'Escape') {
          if (enForm) { if (abierto) { e.preventDefault(); e.stopPropagation(); setAbierto(false); } return; }
          e.stopPropagation(); poner(valor); salir();
        }
      }} />
    {abierto && ops.length > 0 && (
      <div ref={lista} className="men-sug" role="listbox" aria-label={t(persona ? 'Personas' : 'Negocios')} style={pos} onMouseDown={e => e.preventDefault()}>
        {ops.map((p, i) => (
          <button key={p} type="button" role="option" aria-selected={p === valor} tabIndex={-1} className={i === sel ? 'sel' : ''} onClick={() => elegir(p)}>
            {persona && <span className="avatar" style={{ '--h': colorAutor(p) } as React.CSSProperties}>{iniciales(p)}</span>}{p}</button>
        ))}
      </div>
    )}
  </>;
}
