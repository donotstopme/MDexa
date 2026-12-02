import { VERSION_TXT, candadoVigente, type Candado } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { idiomaActual, t, tx } from '../estado/idioma';
import { fmtHora, hace } from '../original/piezas';

export interface Props {
  hayArchivo: boolean; modo: 'lectura' | 'edicion'; masNuevo: boolean; versionArchivo: string; puedeEscribir: boolean;
  candado: Candado | null; usuario: string; guardado: Date | null; puedeDeshacer: boolean; puedeRehacer: boolean; textoDeshacer?: string;
  onTomar(): void; onSoltar(): void; onLiberar(): void; onDeshacer(): void; onRehacer(): void; onAbrir(): void; onManual?(): void;
  pendiente?: string; onAbrirPendiente?(): void;
}

/**
 * Estado del archivo, dentro de la barra superior: quién lo edita, desde cuándo y qué puedes hacer.
 * La clase (libre, mio, otro, solo) da el color a toda la cabecera; la explicación larga sale al pasar el cursor.
 */
/** Lo que se dice del archivo: lo usan la cabecera y el botón flotante */
export function describirEstado(p: Props) {
  let cls = 'libre', icono = 'ojo', titulo: React.ReactNode, detalle: React.ReactNode = null, ayuda = '', acciones: React.ReactNode = null;
  const c = p.candado, mio = !!c && c.usuario === p.usuario;
  if (!p.hayArchivo && p.pendiente) {
    icono = 'carpeta';
    titulo = <>{tx('Último consultado: {n}', { n: <b>{p.pendiente}</b> })}</>; detalle = t('Confirma el permiso para volver a leerlo');
    ayuda = t('El navegador pide confirmar el permiso para volver a leerlo.');
    acciones = <button className="prim" title={t('Abrir {n}', { n: p.pendiente })} onClick={p.onAbrirPendiente}><Ico n="carpeta" /> {t('Reabrir')}</button>;
  } else if (!p.hayArchivo) {
    icono = 'carpeta';
    titulo = <>{tx('Abre o crea un {n} para empezar', { n: <b>.md</b> })}</>;
    detalle = <>{tx('¿Primera vez? Consulta el {n}', { n: <a href="#" onClick={e => { e.preventDefault(); p.onManual?.(); }}>{t('manual de uso')}</a> })}</>;
  } else if (p.masNuevo) {
    cls = 'solo'; icono = 'alerta';
    titulo = <b>{t('Solo lectura: versión más nueva')}</b>; detalle = t('Archivo v{a} · tienes la v{b}', { a: p.versionArchivo, b: VERSION_TXT });
    ayuda = t('El archivo es de una versión más nueva de MDexa. Para no borrar información que esta versión no conoce, no se permite editar, comentar ni restaurar.');
  } else if (!p.puedeEscribir) {
    cls = 'solo';
    titulo = <b>{t('Solo lectura')}</b>; detalle = t('Usa Chrome o Edge para editar');
    ayuda = t('Este navegador no puede bloquear ni escribir el archivo compartido; usa Chrome o Edge para trabajo en equipo.');
  } else if (p.modo === 'edicion') {
    cls = 'mio'; icono = 'lapiz';
    titulo = <b>{t('Estás editando')}</b>; detalle = p.guardado ? t('Guardado {h}', { h: p.guardado.toLocaleTimeString(idiomaActual() === 'en' ? 'en-US' : 'es-MX') }) : t('Cada cambio se guarda al momento');
    ayuda = t('Nadie más puede editar hasta que sueltes el archivo. Cada cambio se guarda al momento.');
    acciones = <>
      <button className="ico-btn" disabled={!p.puedeDeshacer} onClick={p.onDeshacer} title={p.puedeDeshacer ? t('Deshacer {t} (Ctrl+Z)', { t: p.textoDeshacer ?? '' }) : t('Nada que deshacer')} aria-label={t('Deshacer')}><Ico n="deshacer" /></button>
      <button className="ico-btn" disabled={!p.puedeRehacer} onClick={p.onRehacer} title={p.puedeRehacer ? t('Rehacer (Ctrl+Y)') : t('Nada que rehacer')} aria-label={t('Rehacer')}><Ico n="rehacer" /></button>
      <button className="prim" onClick={p.onSoltar}><Ico n="abierto" /> {t('Soltar archivo')}</button></>;
  } else if (c && mio) {
    cls = 'mio'; icono = 'lapiz';
    titulo = <b>{t('Tomado a tu nombre')}</b>; detalle = t('Desde {h}', { h: fmtHora(c.desde) });
    ayuda = t('El archivo sigue tomado a tu nombre. Probablemente recargaste la página mientras editabas.');
    acciones = <><button onClick={p.onLiberar}><Ico n="abierto" /> {t('Soltar')}</button><button className="prim" onClick={p.onTomar}><Ico n="lapiz" /> {t('Continuar editando')}</button></>;
  } else if (c && candadoVigente(c)) {
    cls = 'otro'; icono = 'candado';
    titulo = <>{tx('{n} está editando', { n: <b>{c.usuario}</b> })}</>; detalle = t('Desde {h} · activo {a}', { h: fmtHora(c.desde), a: hace(c.latido) });
    ayuda = t('Puedes ver, pero no editar. La vista se actualiza sola cada 15 segundos.');
    acciones = <button disabled><Ico n="candado" /> {t('Tomar para editar')}</button>;
  } else if (c) {
    cls = 'otro'; icono = 'alerta';
    titulo = <>{tx('{n} tomó el archivo', { n: <b>{c.usuario}</b> })}</>; detalle = t('Sin actividad desde {h}', { h: fmtHora(c.latido) });
    ayuda = t('No tiene actividad: probablemente cerró sin soltarlo.');
    acciones = <button className="prim" onClick={p.onTomar}><Ico n="lapiz" /> {t('Tomar de todos modos')}</button>;
  } else {
    titulo = <b>{t('Libre para editar')}</b>; detalle = t('Nadie lo está editando');
    ayuda = t('Solo lectura. La vista se actualiza sola cada 15 segundos.');
    acciones = <button className="prim" onClick={p.onTomar}><Ico n="lapiz" /> {t('Tomar para editar')}</button>;
  }
  // Texto corto del botón flotante: lo tuyo, o quién lo tiene
  const corto = cls === 'mio' ? t(p.modo === 'edicion' ? 'Editando' : 'Tomado') : cls === 'otro' ? c?.usuario ?? '' : '';
  return { cls, icono, titulo, detalle, ayuda, acciones, corto };
}

export function Banner(p: Props) {
  const { cls, icono, titulo, detalle, ayuda, acciones } = describirEstado(p);
  return (
    <div id="banner" className={`estado ${cls}`} role="status">
      <span className="b-ico"><Ico n={icono} t={20} /></span>
      <div className="est-txt" title={ayuda || undefined}><span>{titulo}</span>{detalle && <span className="det">{detalle}</span>}</div>
      {acciones && <div className="est-acc">{acciones}</div>}
    </div>
  );
}
