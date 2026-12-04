import { useRef, useState } from 'react';
import { PALETA_PROYECTOS } from '@mdexa/core';
import { t, useIdioma } from '../../estado/idioma';
import { PopFlotante } from '../PopFlotante';

/**
 * Elegir el color de un proyecto del Portafolio: la paleta fija de 10 colores y «Automático» (el derivado del nombre).
 * Es un grupo de radios con teclado (flechas mueven y marcan, Inicio/Fin, Espacio o Intro eligen y Esc cierra).
 * La elección se guarda sólo en este equipo.
 */
export function ColorProyecto({ proyecto, actual, elegido, onElegir, onEquipo }: { proyecto: string; /** Índice con que se ve ahora */ actual: number; /** Índice elegido por la persona (undefined: automático) */ elegido: number | undefined; onElegir(c: number | null): void; /** Portafolio compartido: permite sugerir el color a todo el equipo (viaja en la definición compartida) */ onEquipo?(c: number | null): void }) {
  useIdioma();
  const [ancla, setAncla] = useState<HTMLButtonElement | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const nombre = (c: number) => t(PALETA_PROYECTOS[c]!.nombre);
  const cerrar = () => { setAncla(null); boton.current?.focus(); };
  return (
    <>
      <button type="button" ref={boton} className={`pf-colorbtn pfc${actual}`} aria-haspopup="dialog" aria-expanded={!!ancla}
        aria-label={t('Color de {p}: {c}{a}', { p: proyecto, c: nombre(actual), a: elegido === undefined ? t(' (automático)') : '' })} title={t('Cambiar el color del proyecto')}
        onClick={() => setAncla(a => (a ? null : boton.current))}><i className="pf-pt" aria-hidden="true" /></button>
      {ancla && <PopFlotante ancla={ancla} className="pf-colorpop" onCerrar={cerrar} etiqueta="Color del proyecto"><Paleta proyecto={proyecto} actual={actual} elegido={elegido} onElegir={(c, equipo) => { (equipo && onEquipo ? onEquipo : onElegir)(c); cerrar(); }} sugerible={!!onEquipo} /></PopFlotante>}
    </>
  );
}

function Paleta({ proyecto, actual, elegido, onElegir, sugerible }: { proyecto: string; actual: number; elegido: number | undefined; onElegir(c: number | null, equipo: boolean): void; sugerible: boolean }) {
  const [equipo, setEquipo] = useState(false);
  // opciones: «Automático» primero y luego los 10 colores; el foco empieza en la elegida
  const opciones: (number | null)[] = [null, ...PALETA_PROYECTOS.map((_, i) => i)];
  const marcada = elegido === undefined ? null : elegido;
  const [foco, setFoco] = useState<number>(Math.max(0, opciones.indexOf(marcada)));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const ir = (i: number) => { const j = (i + opciones.length) % opciones.length; setFoco(j); refs.current[j]?.focus(); };
  const tecla = (e: React.KeyboardEvent) => {
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); ir(foco + 1); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); ir(foco - 1); }
    else if (k === 'Home') { e.preventDefault(); ir(0); }
    else if (k === 'End') { e.preventDefault(); ir(opciones.length - 1); }
  };
  return (
    <div className="pf-paleta" role="radiogroup" aria-label={t('Color de {p}', { p: proyecto })} onKeyDown={tecla}>
      {opciones.map((c, i) => {
        const on = c === marcada;
        return (
          <button key={c ?? 'auto'} type="button" role="radio" aria-checked={on} tabIndex={foco === i ? 0 : -1} ref={el => { refs.current[i] = el; }} autoFocus={i === foco}
            className={c === null ? `pf-sw auto${on ? ' on' : ''}` : `pf-sw pfc${c}${on ? ' on' : ''}`} data-color={c ?? 'auto'}
            title={c === null ? t('Automático (según el nombre)') : t(PALETA_PROYECTOS[c]!.nombre)} aria-label={c === null ? t('Automático (según el nombre)') : t(PALETA_PROYECTOS[c]!.nombre)}
            onFocus={() => setFoco(i)} onClick={() => onElegir(c, equipo)}>
            {c === null ? <span aria-hidden="true">A</span> : <i aria-hidden="true">{on ? '✓' : ''}</i>}
          </button>
        );
      })}
      {sugerible && <label className="pf-check pf-paleta-eq"><input type="checkbox" checked={equipo} onChange={e => setEquipo(e.target.checked)} /><span>{t('Sugerir este color a todo el equipo')}</span></label>}
      <div className="pf-paleta-pie nd" aria-live="polite">{equipo ? t('Lo verá todo el equipo; cada persona puede cambiarlo en su equipo.') : t('Se guarda sólo en este equipo.')}{elegido === undefined ? ' ' + t('Ahora: automático ({c}).', { c: t(PALETA_PROYECTOS[actual]!.nombre) }) : ''}</div>
    </div>
  );
}
