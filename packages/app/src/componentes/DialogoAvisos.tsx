import { useState } from 'react';
import {
  agruparAvisos, categoriasAvisos, colorAutor, estadoAviso, firmaAviso as firma, iniciales, mencionaA, personasConocidas, textoFechasAviso, tonoCategoria,
  type Aviso, type DatosAviso, type Documento,
} from '@mdexa/core';
import { Ico } from '../original/iconos';
import { fmtCorta, fmtHora, haceLargo } from '../original/piezas';
import { t } from '../estado/idioma';
import { Dialogo } from './Dialogo';
import { CampoMenciones, TextoMenciones } from './CampoMenciones';

const VACIO = { id: null as number | null, categoria: '', texto: '', desde: '', hasta: '', clave: '' };

/** Portafolio: los avisos de todos los proyectos, agrupados por proyecto; `de` dice a qué proyecto pertenece cada uno y `puede` si se puede escribir en él */
export interface AvisosPortafolio { proyectos: { clave: string; nombre: string }[]; de(id: number): string; puede(clave: string): boolean }

/** Tablón de avisos del equipo: notas globales con categoría libre, fechas, @menciones y marca de hecho */
export function DialogoAvisos({ doc, usuario, hoy, escritura, nuevos, portafolio, onGuardar, onMarcar, onBorrar, onCerrar }: {
  doc: Documento; usuario: string; hoy: string; escritura: { ok: boolean; msg: string }; nuevos: ReadonlySet<string>; portafolio?: AvisosPortafolio;
  onGuardar(d: DatosAviso, clave: string): Promise<boolean>; onMarcar(id: number, hecha: boolean): void; onBorrar(a: Aviso): void; onCerrar(): void;
}) {
  const [cat, setCat] = useState(''), [cerrados, setCerrados] = useState(false);
  const [f, setF] = useState<typeof VACIO | null>(null), [ocupado, setOcupado] = useState(false);
  const personas = personasConocidas(doc, usuario), cats = categoriasAvisos(doc.avisos, hoy);
  const categoria = cats.some(c => c.nombre === cat) ? cat : '';                 // si la categoría se quedó sin avisos, vuelve a «Todas»
  const grupos = agruparAvisos(doc.avisos, { categoria, conCerrados: cerrados }, hoy);
  const nCerrados = doc.avisos.filter(a => estadoAviso(a, hoy) !== 'vigente').length, vigentes = doc.avisos.length - nCerrados;
  const primero = portafolio?.proyectos.find(p => portafolio.puede(p.clave))?.clave ?? '';
  const nuevo = () => setF({ ...VACIO, categoria, clave: primero });
  const editar = (a: Aviso) => setF({ id: a.id, categoria: a.categoria, texto: a.texto, desde: a.desde, hasta: a.hasta, clave: portafolio?.de(a.id) ?? '' });
  const guardar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!f || ocupado) return;
    setOcupado(true);
    const ok = await onGuardar({ id: f.id ?? undefined, categoria: f.categoria, texto: f.texto, desde: f.desde, hasta: f.hasta }, f.clave);
    setOcupado(false);
    if (ok) { setCat(c => c); setF(null); }
  };
  const fechas = (a: Aviso) => textoFechasAviso(a, fmtCorta);
  const puede = (a: Aviso) => escritura.ok && (!portafolio || portafolio.puede(portafolio.de(a.id)));
  const porProyecto = portafolio ? portafolio.proyectos.map(p => ({ p, grupos: agruparAvisos(doc.avisos.filter(a => portafolio.de(a.id) === p.clave), { categoria, conCerrados: cerrados }, hoy) })).filter(x => x.grupos.length) : [];
  const grupo = (g: ReturnType<typeof agruparAvisos>[number]) => (
  <section key={g.categoria} className="av-grupo" style={{ '--ch': tonoCategoria(g.categoria) } as React.CSSProperties}>
    <h3><Ico n="etiqueta" t={14} /> {g.categoria} <span className="m-n">{g.avisos.length}</span></h3>
    {g.avisos.map(a => {
      const est = estadoAviso(a, hoy), mencion = !!usuario && a.autor !== usuario && mencionaA({ act: 0, fecha: a.fecha, autor: a.autor, texto: a.texto }, usuario, personas);
      return (
        <div key={a.id} className={`av-fila ${est !== 'vigente' ? 'av-' + est : ''} ${mencion ? 'me-mencionan' : ''}`} data-aviso={a.id}>
          <input type="checkbox" className="av-ok" checked={a.hecha} disabled={!puede(a)} aria-label={a.hecha ? t('Marcar como pendiente') : t('Marcar como hecho')} title={a.hecha ? t('Reabrir') : t('Marcar como hecho')} onChange={e => onMarcar(a.id, e.target.checked)} />
          <div className="av-cuerpo">
            <div className="av-txt"><TextoMenciones texto={a.texto} personas={personas} usuario={usuario} /></div>
            <div className="av-meta">
              {fechas(a) && <span className="av-fecha"><Ico n="calendario" t={12} /> {fechas(a)}</span>}
              {est === 'vencido' && <span className="chip venc">{t('Vencido')}</span>}
              {est === 'hecho' && <span className="chip es-verde">{t('Hecho')}</span>}
              {nuevos.has(firma(a)) && <span className="nov-mark nueva">{t('Nuevo')}</span>}
              <span className="avatar av-avatar" style={{ '--h': colorAutor(a.autor) } as React.CSSProperties} title={a.autor}>{iniciales(a.autor) || '?'}</span>
              <span className="nd" title={fmtHora(a.fecha)}>{a.autor} · {haceLargo(a.fecha)}</span>
            </div>
          </div>
          {puede(a) && <div className="av-acc"><button className="ico-btn" title={t('Editar')} aria-label={t('Editar aviso')} onClick={() => editar(a)}><Ico n="lapiz" t={14} /></button>
            <button className="ico-btn peligro" title={t('Eliminar')} aria-label={t('Eliminar aviso')} onClick={() => onBorrar(a)}><Ico n="basura" t={14} /></button></div>}
        </div>
      );
    })}
  </section>);
  return (
    <Dialogo id="dlgAvisos" className="grande" onCerrar={onCerrar}>
      <div className="rep-barra">
        <strong><Ico n="aviso" t={18} /> {t('Avisos')} <span className="nd" style={{ fontWeight: 400 }}>· {t('{n} {n|vigente|vigentes}', { n: vigentes })}</span></strong>
        <div className="barra"><button type="button" disabled={!escritura.ok || !!f || (!!portafolio && !primero)} onClick={nuevo}><Ico n="mas" /> {t('Nuevo aviso')}</button><button className="prim" onClick={onCerrar}>{t('Cerrar')}</button></div>
      </div>
      <div className="contenido av-cont">
        {!escritura.ok && <p className="nd"><Ico n="candado" t={13} /> {escritura.msg}</p>}
        {f && (
          <form className="av-form" noValidate onSubmit={guardar}>
            <h3>{f.id ? t('Editar aviso #{id}', { id: f.id }) : t('Nuevo aviso')}</h3>
            <div className="grid">
              {portafolio && <label className="todo"><span className="campo-tit"><Ico n="portafolio" t={14} />{t('Proyecto')} <b>*</b></span>
                <select value={f.clave} disabled={f.id != null} onChange={e => setF({ ...f, clave: e.target.value })} aria-label={t('Proyecto')}>
                  {portafolio.proyectos.map(p => <option key={p.clave} value={p.clave} disabled={!portafolio.puede(p.clave) && p.clave !== f.clave}>{p.nombre}</option>)}</select></label>}
              <label><span className="campo-tit"><Ico n="etiqueta" t={14} />{t('Categoría')} <b>*</b></span>
                <input list="listaCatAvisos" autoFocus placeholder={t('Ej. Vacaciones, Guardias')} value={f.categoria} onChange={e => setF({ ...f, categoria: e.target.value })} />
                <datalist id="listaCatAvisos">{cats.map(c => <option key={c.nombre} value={c.nombre} />)}</datalist></label>
              <div className="av-fechas">
                <label><span className="campo-tit"><Ico n="calendario" t={14} />{t('Desde')}</span><input type="date" value={f.desde} onChange={e => setF({ ...f, desde: e.target.value })} /></label>
                <label><span className="campo-tit"><Ico n="calendario" t={14} />{t('Hasta')}</span><input type="date" value={f.hasta} onChange={e => setF({ ...f, hasta: e.target.value })} /></label>
              </div>
              <label className="todo"><span className="campo-tit"><Ico n="nota" t={14} />{t('Aviso')} <b>*</b></span>
                <CampoMenciones valor={f.texto} onChange={texto => setF({ ...f, texto })} personas={personas} usuario={usuario} rows={3}
                  placeholder={t('Qué quieres que sepa el equipo. Usa @ para mencionar a alguien. (Ctrl+Enter para guardar)')} onEnviar={() => void guardar()} /></label>
            </div>
            <div className="pie"><span className="ayuda">{t('* Obligatorio · las fechas son opcionales; al pasar «hasta», el aviso se va solo a vencidos')}</span>
              <div className="barra"><button type="button" onClick={() => setF(null)}><Ico n="x" /> {t('Cancelar')}</button><button type="submit" className="prim" disabled={ocupado}><Ico n="check" /> {t('Guardar')}</button></div></div>
          </form>)}
        {!!cats.length && (
          <div className="av-filtros">
            <div className="av-cats" role="group" aria-label={t('Categorías')}>
              <button type="button" className={`av-cat todas ${categoria ? '' : 'on'}`} aria-pressed={!categoria} onClick={() => setCat('')}>{t('Todas')} <span className="nd">{cerrados ? doc.avisos.length : vigentes}</span></button>
              {cats.map(c => <button key={c.nombre} type="button" style={{ '--ch': tonoCategoria(c.nombre) } as React.CSSProperties} className={`av-cat ${categoria === c.nombre ? 'on' : ''}`} aria-pressed={categoria === c.nombre} onClick={() => setCat(c.nombre)}>{c.nombre} <span className="nd">{cerrados ? c.total : c.vigentes}</span></button>)}
            </div>
            {!!nCerrados && <label className="check"><input type="checkbox" checked={cerrados} onChange={e => setCerrados(e.target.checked)} /> {t('Ver hechos y vencidos ({n})', { n: nCerrados })}</label>}
          </div>)}
        {!doc.avisos.length && <div className="vacio"><Ico n="aviso" t={26} /><p>{t('Todavía no hay avisos. Aquí puedes dejar lo que todo el equipo debe saber: vacaciones, guardias, cambios de horario…')}</p></div>}
        {!!doc.avisos.length && !grupos.length && <div className="vacio"><Ico n="check" t={26} /><p>{categoria ? t('No hay avisos vigentes en {c}.', { c: categoria }) : t('No hay avisos vigentes.')}</p></div>}
        {portafolio
          ? porProyecto.map(x => <div key={x.p.clave} className="pf-av-proy"><h2><Ico n="portafolio" t={15} /> {x.p.nombre}</h2>{x.grupos.map(grupo)}</div>)
          : grupos.map(grupo)}
      </div>
    </Dialogo>
  );
}
