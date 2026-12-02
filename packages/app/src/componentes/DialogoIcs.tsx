import { useState } from 'react';
import { actividadesIcs, generarICS, hitosIcs, normaliza, type Actividad, type Documento, type Hito } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { t, tx } from '../estado/idioma';
import { Dialogo } from './Dialogo';

/** Exportar las fechas fin al calendario (.ics para Outlook, Google o Apple) */
export function DialogoIcs({ doc, archivo, usuario, visibles, generar, onExportar, onCerrar }: {
  doc: Documento; archivo: string; usuario: string; visibles: Actividad[]; onExportar(nombre: string, contenido: string, n: number): void; onCerrar(): void;
  /** Portafolio: arma el calendario con los eventos de cada proyecto */
  generar?(acts: Actividad[], alarma: boolean, hitos: Hito[]): string;
}) {
  const [que, setQue] = useState<'mias' | 'filtradas' | 'todas'>(usuario ? 'mias' : 'todas'), [term, setTerm] = useState(false), [alarma, setAlarma] = useState(true), [conHitos, setConHitos] = useState(true);
  const { lista, sinFin } = actividadesIcs(doc, que, visibles, usuario, term);
  const hitos = conHitos ? hitosIcs(doc, que, visibles, usuario, term) : [];
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lista.length && !hitos.length) return;
    const slug = (s: string) => normaliza(s).replace(/[^a-z0-9]+/g, '-');
    const nombre = `${slug(doc.meta.proyecto || archivo.replace(/\.md$/i, '')) || 'actividades'}${que === 'mias' ? '-' + slug(usuario) : ''}.ics`;
    onExportar(nombre, generar ? generar(lista, alarma, hitos) : generarICS(doc, lista, alarma, archivo, new Date(), hitos), lista.length + hitos.length);
  };
  return (
    <Dialogo id="dlgIcs" onCerrar={onCerrar}>
      <form noValidate onSubmit={enviar}>
        <h2><Ico n="calendario" t={20} /> {t('Exportar al calendario')}</h2>
        <p className="nd" style={{ marginTop: 0 }}>{tx('Genera un archivo {i}: ábrelo con doble clic y Outlook agrega las fechas fin como eventos de todo el día (también sirve para Google Calendar o Apple).', { i: <b>.ics</b> })}</p>
        <div className="ics-op">
          <label className="check"><input type="radio" name="icsQue" checked={que === 'mias'} disabled={!usuario} onChange={() => setQue('mias')} /> {t('Solo las mías')} <span className="nd">{usuario ? `(${usuario})` : t('(indica tu nombre primero)')}</span></label>
          <label className="check"><input type="radio" name="icsQue" checked={que === 'filtradas'} onChange={() => setQue('filtradas')} /> {t('Las que se ven con los filtros actuales')}</label>
          <label className="check"><input type="radio" name="icsQue" checked={que === 'todas'} onChange={() => setQue('todas')} /> {t('Todas')}</label>
          <label className="check"><input type="checkbox" checked={term} onChange={e => setTerm(e.target.checked)} /> {t('Incluir terminadas y canceladas')}</label>
          {!!doc.hitos.length && <label className="check"><input type="checkbox" checked={conHitos} onChange={e => setConHitos(e.target.checked)} /> {t('Incluir hitos')}</label>}
          <label className="check"><input type="checkbox" checked={alarma} onChange={e => setAlarma(e.target.checked)} /> {t('Recordatorio la tarde anterior (9:00 p.m.)')}</label>
        </div>
        <p className="nd"><Ico n="calendario" t={14} /> {hitos.length
          ? tx('Se exportarán {a} y {h} como eventos de todo el día en su fecha fin.', { a: <b>{t('{n} {n|actividad|actividades}', { n: lista.length })}</b>, h: <b>{t('{n} {n|hito|hitos}', { n: hitos.length })}</b> })
          : tx('Se exportarán {a} como eventos de todo el día en su fecha fin.', { a: <b>{t('{n} {n|actividad|actividades}', { n: lista.length })}</b> })}{sinFin > 0 && ' ' + t('{n} {n|no tiene fecha fin y se omitirá|no tienen fecha fin y se omitirán}.', { n: sinFin })}</p>
        <p className="nd" style={{ fontSize: 12 }}>{t('Si vuelves a importar el archivo después, Outlook actualiza los eventos que ya tenía en lugar de duplicarlos.')}</p>
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}><Ico n="x" /> {t('Cancelar')}</button><button type="submit" className="prim" disabled={!lista.length && !hitos.length}><Ico n="descargar" /> {t('Descargar .ics')}</button></div></div>
      </form>
    </Dialogo>
  );
}
