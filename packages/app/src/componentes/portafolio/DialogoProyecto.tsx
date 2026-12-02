import { useState } from 'react';
import { t, useIdioma } from '../../estado/idioma';
import { Ico } from '../../original/iconos';
import { Dialogo } from '../Dialogo';

export interface OpcionProyecto { ref: string; nombre: string; /** Quién lo está editando (no se puede elegir) */ ocupado: string }

/** Textos del diálogo (por omisión, los de «Nueva actividad») */
export interface TextosProyecto { icono: string; titulo: string; texto: string; boton: string; }
const NUEVA = (): TextosProyecto => ({ icono: 'mas', titulo: t('Nueva actividad'), texto: t('¿En qué proyecto va la actividad? Se toma solo ese proyecto al guardarla.'), boton: t('Continuar') });

/** En el Portafolio, las acciones que operan sobre un proyecto (nueva actividad, renombrar, importar, mover…) piden primero cuál */
export function DialogoProyecto({ opciones, inicial, textos, onElegir, onCerrar }: { opciones: OpcionProyecto[]; inicial: string; textos?: TextosProyecto; onElegir(ref: string): void; onCerrar(): void }) {
  const x = textos ?? NUEVA();
  useIdioma();
  const libres = opciones.filter(o => !o.ocupado);
  const [ref, setRef] = useState(libres.some(o => o.ref === inicial) ? inicial : libres[0]?.ref ?? '');
  return (
    <Dialogo onCerrar={onCerrar}>
      <form noValidate onSubmit={e => { e.preventDefault(); if (ref) { onCerrar(); onElegir(ref); } }}>
        <h2><Ico n={x.icono} t={20} /> {x.titulo}</h2>
        <p>{x.texto}</p>
        <div className="grid"><label className="todo">{t('Proyecto')}
          <select autoFocus value={ref} onChange={e => setRef(e.target.value)} aria-label={t('Proyecto')}>
            {opciones.map(o => <option key={o.ref} value={o.ref} disabled={!!o.ocupado}>{o.ocupado ? t('{p} (lo edita {u})', { p: o.nombre, u: o.ocupado }) : o.nombre}</option>)}
          </select></label></div>
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}>{t('Cancelar')}</button><button type="submit" className="prim" disabled={!ref}><Ico n="check" /> {x.boton}</button></div></div>
      </form>
    </Dialogo>
  );
}
