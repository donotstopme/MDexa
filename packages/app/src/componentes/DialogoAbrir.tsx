import { useEffect, useState } from 'react';
import { Ico } from '../original/iconos';
import { fmtHora } from '../original/piezas';
import { t } from '../estado/idioma';
import type { Sesion } from '../estado/sesion';
import { Dialogo } from './Dialogo';

type Rec = { nombre: string; proyecto: string; abierto: string; actual: boolean };

/** «Abrir archivo»: los archivos abiertos antes en este navegador (como el HTML original) o «Explorar…» */
export function DialogoAbrir({ sesion, onCerrar }: { sesion: Sesion; onCerrar(): void }) {
  const alm = sesion.almacen;
  const [lista, setLista] = useState<Rec[] | null>(null);
  const cargar = () => { void alm.recientes!().then(setLista); };
  useEffect(cargar, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const abrir = (i: number) => { onCerrar(); void sesion.abrirReciente(i); };
  const explorar = () => { onCerrar(); void sesion.abrir(); };
  const quitar = async (i: number) => { await alm.quitarReciente!(i); cargar(); };
  const limpiar = async () => {
    if (!lista?.length || !window.confirm(t('¿Quitar todos los archivos de la lista de recientes? Los archivos no se borran.'))) return;
    await alm.limpiarRecientes!(); cargar();
  };
  return (
    <Dialogo id="dlgAbrir" onCerrar={onCerrar}>
      <h2><Ico n="carpeta" t={20} /> {t('Abrir archivo')}</h2>
      <p>{t('Archivos abiertos recientemente en este navegador. Elige uno, o explora para abrir otro .md.')}</p>
      <ul className="recientes">
        {lista && !lista.length && <li className="vacio-rec">{t('Todavía no has abierto archivos en este navegador. Usa "Explorar…".')}</li>}
        {(lista ?? []).map((r, i) => (
          <li key={i}>
            <button type="button" className="rec" onClick={() => abrir(i)}>
              <svg className="ico-doc" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
              <span className="rec-txt"><b>{r.nombre}</b><span>{r.proyecto ? r.proyecto + ' · ' : ''}{t('Abierto {f}', { f: fmtHora(r.abierto) })}</span></span>
              {r.actual && <span className="tag">{t('abierto ahora')}</span>}
            </button>
            <button type="button" className="quitar" title={t('Quitar de la lista')} onClick={() => void quitar(i)}>×</button>
          </li>
        ))}
      </ul>
      <div className="pie">
        <button type="button" className="peligro" onClick={() => void limpiar()}>{t('Limpiar lista')}</button>
        <div className="barra"><button type="button" onClick={onCerrar}><Ico n="x" /> {t('Cancelar')}</button><button type="button" className="prim" onClick={explorar}>{t('Explorar…')}</button></div>
      </div>
    </Dialogo>
  );
}
