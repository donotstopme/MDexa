import { Ico } from '../original/iconos';
import { Dialogo } from './Dialogo';
import { t, useIdioma } from '../estado/idioma';

/** Avisa que el archivo se soltó solo por inactividad y ofrece volver a tomarlo */
export function DialogoInactividad({ minutos, onCerrar, onTomar }: { minutos: number; onCerrar(): void; onTomar(): void }) {
  useIdioma();
  return (
    <Dialogo onCerrar={onCerrar}>
      <h2><Ico n="abierto" t={20} /> {t('Archivo soltado por inactividad')}</h2>
      <p>{t('Pasaron {m} min sin cambios tuyos, así que el archivo se soltó para que otra persona pueda editarlo. Lo que ya habías hecho quedó guardado.', { m: minutos })}</p>
      <div className="pie"><span /><div className="barra">
        <button type="button" onClick={onCerrar}>{t('Cerrar')}</button>
        <button type="button" className="prim" autoFocus onClick={onTomar}><Ico n="lapiz" /> {t('Tomar para editar')}</button>
      </div></div>
    </Dialogo>
  );
}
