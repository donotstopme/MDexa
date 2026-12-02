import { useMemo, useState } from 'react';
import { ACCIONES_BIT, addDias, autoresBit, bitacoraCsv, colorAutor, filtrarBitacora, hoy, iniciales, nombreActBit, unicos, type Documento } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { colorEstado, fmtTxt, regional } from '../original/piezas';
import { t } from '../estado/idioma';
import { Dialogo } from './Dialogo';

const valorBit = (k: string, v: string) => (!v ? '—' : ['inicio', 'fin', 'metaInicio', 'metaFin'].includes(k) && /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtTxt(v) : k === 'prioridad' || k === 'tamano' ? t(v) : v);

/** Bitácora de cambios: quién cambió qué y cuándo, con filtros y descarga a CSV */
export function DialogoBitacora({ doc, act, onIr, onCerrar }: { doc: Documento; act: number | null; onIr(id: number): void; onCerrar(): void }) {
  const [texto, setTexto] = useState(''), [autor, setAutor] = useState(''), [periodo, setPeriodo] = useState(act != null ? 0 : 7), [solo, setSolo] = useState(act), [proyecto, setProyecto] = useState('');
  // Portafolio: cada renglón sabe de qué proyecto viene y se puede filtrar por uno
  const proyectos = useMemo(() => unicos(doc.bitacora.map(e => e.proyecto ?? '').filter(Boolean)).sort((a, b) => a.localeCompare(b, 'es')), [doc]);
  const es = useMemo(() => filtrarBitacora(doc, { texto, autor, periodo, act: solo }).filter(e => !proyecto || e.proyecto === proyecto), [doc, texto, autor, periodo, solo, proyecto]);
  const hoyS = hoy(), ayer = addDias(hoyS, -1);
  const fmtV = (k: string, v: string) => (k === 'estado' ? <span className={`es-${colorEstado(v || 'Backlog')}`}>{t(v || 'Backlog')}</span> : <>{valorBit(k, v)}</>);
  const csv = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bitacoraCsv(doc, es)], { type: 'text/csv' })); a.download = `bitacora-${hoyS}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  let diaActual = '';
  return (
    <Dialogo id="dlgBit" className="grande" onCerrar={onCerrar}>
      <div className="rep-barra">
        <strong><Ico n="reloj" t={18} /> {t('Bitácora')} <span className="nd" style={{ fontWeight: 400 }}>· {t('{n} {n|movimiento|movimientos}', { n: es.length })}</span></strong>
        <div className="barra"><button onClick={csv}><Ico n="descargar" /> {t('Descargar .csv')}</button><button className="prim" onClick={onCerrar}><Ico n="x" /> {t('Cerrar')}</button></div>
      </div>
      <div className="bit-filtros">
        <div className="buscar"><Ico n="buscar" /><input placeholder={t('Buscar en la bitácora…')} value={texto} onChange={e => setTexto(e.target.value)} /></div>
        <select value={autor} onChange={e => setAutor(e.target.value)}><option value="">{t('Todas las personas')}</option>{autoresBit(doc).map(a => <option key={a}>{a}</option>)}</select>
        {proyectos.length > 0 && <select aria-label={t('Proyecto')} value={proyecto} onChange={e => setProyecto(e.target.value)}><option value="">{t('Todos los proyectos')}</option>{proyectos.map(p => <option key={p}>{p}</option>)}</select>}
        <select value={periodo} onChange={e => setPeriodo(+e.target.value)}><option value={1}>{t('Hoy')}</option><option value={7}>{t('Últimos 7 días')}</option><option value={30}>{t('Últimos 30 días')}</option><option value={0}>{t('Todo')}</option></select>
        {solo != null && <span className="bit-chip">{t('Solo:')} <b>{nombreActBit(doc, solo).nombre}</b> <button className="ico-btn" title={t('Ver toda la bitácora')} aria-label={t('Ver toda la bitácora')} onClick={() => setSolo(null)}><Ico n="x" t={12} /></button></span>}
      </div>
      <div className="contenido">
        {!es.length && <div className="vacio" style={{ textAlign: 'center', color: 'var(--muted)', padding: 40 }}><Ico n="reloj" t={28} />
          <p>{doc.bitacora.length ? t('No hay movimientos con estos filtros.') : t('Todavía no hay movimientos. La bitácora se llena sola cada vez que alguien edita el archivo.')}</p></div>}
        {es.map(e => {
          const d = new Date(e.fecha), dia = d.toLocaleDateString('en-CA'), cab = dia !== diaActual;
          diaActual = dia;
          const etq = dia === hoyS ? t('Hoy') : dia === ayer ? t('Ayer') : d.toLocaleDateString(regional(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
          const ac = ACCIONES_BIT[e.accion] || { ic: 'lapiz', c: 'gris', t: e.accion }, a = e.act != null ? nombreActBit(doc, e.act) : null;
          return (
            <div key={e.fecha + e.autor + e.act + e.accion + (e.proyecto ?? '')}>
              {cab && <h3 className="bit-dia">{etq.charAt(0).toUpperCase() + etq.slice(1)}</h3>}
              <div className="bit-e">
                <span className="bit-hora">{d.toLocaleTimeString(regional(), { hour: '2-digit', minute: '2-digit' })}</span>
                <span className="avatar sm" style={{ '--h': colorAutor(e.autor) } as React.CSSProperties} title={e.autor}>{iniciales(e.autor) || '?'}</span>
                <div className="bit-cuerpo">
                  <div className="bit-l1"><b>{e.autor}</b> <span className={`bit-acc es-${ac.c}`}><Ico n={ac.ic} t={13} /> {t(ac.t)}</span>
                    {a && <>{a.existe ? <a href="#" onClick={ev => { ev.preventDefault(); onCerrar(); onIr(e.act!); }}>{a.nombre}</a> : <span className="tachado" title={t('Esta actividad ya no existe')}>{a.nombre}</span>} <span className="nd">{a.negocio}</span></>}
                    {!a && e.proyecto && <span className="nd pf-bit-proy">{e.proyecto}</span>}</div>
                  {(e.accion === 'hito' || e.accion === 'aviso' || e.accion === 'movió') && <div className="nd">{e.detalle}</div>}
                  {e.campos.length > 0 && <ul className="nov-cambios">{e.campos.map(c => <li key={c.k}>{t(c.etq)}: <s>{fmtV(c.k, c.antes)}</s> → <b>{fmtV(c.k, c.despues)}</b></li>)}</ul>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Dialogo>
  );
}
