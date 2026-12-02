import { borrarHito, claseHito, previosDe, textoRecorrido, guardarHito, hitosOrdenados, hoy, infoHito, porIncluir, type Documento, type Hito } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { fmtTxt } from '../original/piezas';
import { Dialogo } from './Dialogo';
import { t, useIdioma } from '../estado/idioma';

export const COLOR_HITO = { Cumplido: 'es-verde', 'En tiempo': 'es-gris', 'En riesgo': 'es-amar', Vencido: 'es-rojo' } as const;

/** Lista de hitos con su avance; con el archivo tomado se pueden crear, cambiar y borrar */
export function DialogoHitos({ doc, usuario, editando, onNuevo, onEditarHito, onEditar, aviso, onCerrar }: {
  doc: Documento; usuario: string; editando: boolean; onNuevo(): void; onEditarHito(id: number): void; onEditar(fn: (d: Documento) => Documento): void; aviso(m: string): void; onCerrar(): void;
}) {
  useIdioma();
  const lista = hitosOrdenados(doc.hitos);
  const cambiar = (h: Hito, cambio: Partial<Hito>, ids: Set<number> | undefined, msg: string) => {
    onEditar(d => { const r = guardarHito(d, { ...h, ...cambio }, usuario, ids); return 'doc' in r ? r.doc : d; });
    aviso(msg);
  };
  const borrar = (h: Hito) => {
    const n = doc.actividades.filter(a => a.hito === h.id).length;
    if (!window.confirm(t('¿Eliminar el hito «{n}»?', { n: h.nombre }) + (n ? '\n\n' + t('{n} {n|actividad se conserva|actividades se conservan}, sin hito.', { n }) : '') + '\n\n' + t('Se puede deshacer con Ctrl+Z.'))) return;
    onEditar(d => borrarHito(d, h.id, usuario)); aviso(t('Hito eliminado'));
  };
  return (
    <Dialogo id="dlgHitos" className="grande" onCerrar={onCerrar}>
      <div className="rep-barra">
        <strong><Ico n="bandera" t={18} /> {t('Hitos')} <span className="nd" style={{ fontWeight: 400 }}>· {t('{n} {n|hito|hitos}', { n: lista.length })}</span></strong>
        <div className="barra">{editando && <button onClick={onNuevo}><Ico n="mas" /> {t('Nuevo hito')}</button>}<button className="prim" onClick={onCerrar}><Ico n="x" /> {t('Cerrar')}</button></div>
      </div>
      <div className="contenido">
        {!editando && <p className="nd">{t('Toma el archivo para crear o cambiar hitos.')}</p>}
        {!lista.length && <p className="nd">{t('Todavía no hay hitos. Un hito es un entregable con fecha; las actividades que incluye forman su fase.')}</p>}
        {!!lista.length && (
          <table>
            <thead><tr><th>{t('Fecha')}</th><th>{t('Hito')}</th><th>{t('Negocios')}</th><th>{t('Actividades')}</th><th>{t('Avance')}</th><th>{t('Estado')}</th>{editando && <th />}</tr></thead>
            <tbody>{lista.map(h => {
              const i = infoHito(doc, h, hoy()), faltan = porIncluir(doc, h);
              return (
                <tr key={h.id} data-hito={h.id}>
                  <td>{h.fecha ? fmtTxt(h.fecha) : '—'}</td>
                  <td className="txt"><i className={`hito-punto ${claseHito(h, i.estado)}`} />{h.nombre}
                    {h.descripcion && <div className="nd hito-desc">{h.descripcion}</div>}
                    {i.inicio && <div className="nd">{t('Fase desde el {f}', { f: fmtTxt(i.inicio) })}</div>}
                    {!!h.depende?.length && <div className="nd">{t('Depende de')}: {previosDe(doc.hitos, h).map(x => `${x.nombre}${i.espera.some(y => y.id === x.id) ? '' : ' ✓'}`).join(', ')}</div>}
                    {!!h.cambios?.length && <div className="hito-recorrido" title={h.cambios.map(c => `${fmtTxt(c.antes)} → ${fmtTxt(c.despues)} (${c.autor})`).join('\n')}>↻ {textoRecorrido(h)}</div>}
                    {editando && !!faltan.length && <div className="hito-aviso">{t('{n} {n|actividad más encaja|actividades más encajan}', { n: faltan.length })}
                      <button title={faltan.map(a => `#${a.id} ${a.actividad.split('\n')[0]}`).join('\n')} onClick={() => cambiar(h, {}, new Set([...doc.actividades.filter(a => a.hito === h.id), ...faltan].map(a => a.id)), t('{n} {n|actividad agregada|actividades agregadas} a «{h}»', { n: faltan.length, h: h.nombre }))}>
                        <Ico n="mas" t={13} /> {t('Incluir')}</button></div>}</td>
                  <td>{h.negocios.map(n => <span key={n} className="tag">{n}</span>)}</td>
                  <td>{i.hechas}/{i.total}</td>
                  <td>{i.pct}%</td>
                  <td><b className={COLOR_HITO[i.estado]}>{t(i.estado)}</b><div className="nd">{i.detalle}</div></td>
                  {editando && <td className="acc">
                    {!h.cumplido && !i.total && <button className="ico-btn" title={t('Marcar como cumplido hoy')} aria-label={t('Marcar como cumplido')} onClick={() => cambiar(h, { cumplido: hoy() }, undefined, t('Hito cumplido'))}><Ico n="check" /></button>}
                    <button className="ico-btn" title={t('Editar hito')} aria-label={t('Editar hito')} onClick={() => onEditarHito(h.id)}><Ico n="lapiz" /></button>
                    <button className="ico-btn peligro" title={t('Eliminar hito')} aria-label={t('Eliminar hito')} onClick={() => borrar(h)}><Ico n="basura" /></button></td>}
                </tr>
              );
            })}</tbody>
          </table>
        )}
      </div>
    </Dialogo>
  );
}
