import { useState } from 'react';
import { COLORES_ETQ, SIN_NEGOCIO, colorNegocio, unicos, vencida, type ColorEtiqueta, type Documento } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { t } from '../estado/idioma';
import { Dialogo } from './Dialogo';

function Nombre({ n, editable, enfocar, onRenombrar }: { n: string; editable: boolean; enfocar: boolean; onRenombrar(nuevo: string): void }) {
  const [v, setV] = useState(n), [ant, setAnt] = useState(n);
  if (n !== ant) { setAnt(n); setV(n); }
  const salir = () => { const nu = v.trim(); if (editable && nu && nu !== n) onRenombrar(nu); else setV(n); };
  return <input className="etq-adm-nom" value={v} disabled={!editable} autoFocus={enfocar} maxLength={60} placeholder={n ? undefined : t('Sin negocio')} aria-label={t('Nombre del negocio')}
    onFocus={e => e.target.select()} onChange={e => setV(e.target.value)} onBlur={salir}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { e.stopPropagation(); setV(n); (e.target as HTMLInputElement).blur(); } }} />;
}

/** Gestionar los negocios del archivo: nombre (si ya existe otro igual, se juntan) y color; los cambios se aplican al momento */
export function DialogoNegocios({ doc, editando = true, inicial, onRenombrar, onColor, onCerrar }: {
  doc: Documento; editando?: boolean; /** Negocio que se resalta al abrir ('' o SIN_NEGOCIO = sin negocio) */ inicial?: string;
  onRenombrar(viejo: string, nuevo: string): void; onColor(negocio: string, color: ColorEtiqueta | null): void; onCerrar(): void;
}) {
  const [colorDe, setColorDe] = useState('');
  const negs = unicos(doc.actividades.map(a => a.negocio)).filter(Boolean).sort((a, b) => a.localeCompare(b, 'es'));
  const sin = doc.actividades.some(a => !a.negocio), todos = sin ? [...negs, ''] : negs;
  const foco = inicial === SIN_NEGOCIO ? '' : inicial;
  return (
    <Dialogo id="dlgNeg" onCerrar={onCerrar}>
      <h2><Ico n="tienda" t={20} /> {t('Administrar negocios')}</h2>
      <p className="nd">{todos.length ? t('{n} {n|negocio|negocios}. Los cambios se aplican en todas sus actividades.', { n: negs.length }) : ''}</p>
      <div className="etq-adm">
        {todos.length ? todos.map(n => {
          const acts = doc.actividades.filter(a => (a.negocio || '') === n), col = colorNegocio(n, doc.coloresNeg), venc = acts.filter(a => vencida(a)).length;
          return (
            <div key={n || '(sin)'}>
              <div className={`etq-adm-fila${foco === n ? ' neg-resalta' : ''}`}>
                {n
                  ? <button type="button" className={`etq-col${col ? ` etq-${col}` : ' neg-sin'}`} disabled={!editando} title={t('Cambiar color')} aria-label={t('Cambiar color')} onClick={() => setColorDe(colorDe === n ? '' : n)}>{col ? '' : '∅'}</button>
                  : <span className="etq-col neg-sin" aria-hidden="true" style={{ visibility: 'hidden' }} />}
                <Nombre n={n} editable={editando} enfocar={foco === n} onRenombrar={nuevo => onRenombrar(n, nuevo)} />
                <span className="nd">{t('{n} {n|actividad|actividades}', { n: acts.length })}{venc > 0 && <> · <span className="es-rojo">{t('{n} {n|vencida|vencidas}', { n: venc })}</span></>}</span>
                {n ? <span className={`tag${col ? ` tag-col etq-${col}` : ''}`}>{n}</span> : <span />}
              </div>
              {n && colorDe === n && <div className="etq-paleta" role="radiogroup" aria-label={t('Color del negocio')}>
                <button type="button" role="radio" aria-checked={!col} className={`neg-sin ${!col ? 'on' : ''}`} title={t('Sin color')} aria-label={t('Sin color')} onClick={() => { onColor(n, null); setColorDe(''); }}>∅</button>
                {(Object.entries(COLORES_ETQ) as [ColorEtiqueta, string][]).map(([c, nom]) => (
                  <button key={c} type="button" role="radio" aria-checked={c === col} className={`etq-col etq-${c} ${c === col ? 'on' : ''}`} title={t(nom)} aria-label={t(nom)} onClick={() => { onColor(n, c); setColorDe(''); }} />))}</div>}
            </div>
          );
        }) : <div className="vacio"><Ico n="tienda" t={24} /><p>{t('Aún no hay negocios.')}</p></div>}
      </div>
      <div className="pie"><span className="ayuda">{editando ? <><Ico n="check" t={13} /> {t('Escribe el nuevo nombre y presiona Enter. Si ya existe, se juntan. Se puede deshacer con Ctrl+Z.')}</> : <><Ico n="candado" t={13} /> {t('Toma el archivo para editar los negocios.')}</>}</span>
        <div className="barra"><button type="button" onClick={onCerrar}><Ico n="x" /> {t('Cerrar')}</button></div></div>
    </Dialogo>
  );
}
