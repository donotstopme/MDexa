import { useState } from 'react';
import { SIN_NEGOCIO, infoRenombrarNegocio, unicos, type Documento } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { t } from '../estado/idioma';
import { Dialogo } from './Dialogo';

/** Renombrar un negocio en todas sus actividades (si el nombre ya existe, se juntan) */
export function DialogoRenombrar({ doc, inicial, onRenombrar, onCerrar }: { doc: Documento; inicial?: string; onRenombrar(viejo: string, nuevo: string): void; onCerrar(): void }) {
  const negs = unicos(doc.actividades.map(a => a.negocio)).filter(Boolean).sort((a, b) => a.localeCompare(b, 'es')), sin = doc.actividades.some(a => !a.negocio);
  const ini = inicial === SIN_NEGOCIO ? '' : (inicial ?? negs[0] ?? '');
  const [viejo, setViejo] = useState(ini), [nuevo, setNuevo] = useState(ini);
  const i = infoRenombrarNegocio(doc, viejo, nuevo), nu = nuevo.trim();
  return (
    <Dialogo id="dlgNeg" onCerrar={onCerrar}>
      <form noValidate onSubmit={e => { e.preventDefault(); if (nu && nu !== viejo) { onRenombrar(viejo, nu); onCerrar(); } }}>
        <h2><Ico n="tienda" t={20} /> {t('Renombrar negocio')}</h2>
        <div className="grid">
          <label>{t('Negocio')}<select value={viejo} onChange={e => setViejo(e.target.value)}>{negs.map(n => <option key={n} value={n}>{n}</option>)}{sin && <option value="">{SIN_NEGOCIO}</option>}</select></label>
          <label>{t('Nuevo nombre')}<input list="listaNegRen" autoComplete="off" autoFocus value={nuevo} onChange={e => setNuevo(e.target.value)} onFocus={e => e.target.select()} /></label>
          <datalist id="listaNegRen">{negs.map(n => <option key={n} value={n} />)}</datalist>
        </div>
        <p className="nd">{!nu ? t('Escribe el nuevo nombre.') : i.mismo ? t('Es el mismo nombre.') : i.existente
          ? <><Ico n="alerta" t={14} /> <b>{i.existente}</b>{t(' ya existe: {n} {n|actividad se juntará|actividades se juntarán} con sus {m} {m|actividad|actividades}.', { n: i.n, m: i.m })}</>
          : t('Se cambiará el negocio de {n} {n|actividad|actividades}.', { n: i.n })}</p>
        <div className="pie"><span className="ayuda">{t('Se puede deshacer con Ctrl+Z')}</span>
          <div className="barra"><button type="button" onClick={onCerrar}>{t('Cancelar')}</button><button type="submit" className="prim" disabled={!nu || i.mismo}><Ico n="check" /> {i.existente ? t('Juntar') : t('Renombrar')}</button></div></div>
      </form>
    </Dialogo>
  );
}
