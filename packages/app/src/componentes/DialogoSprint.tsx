import { useMemo, useState } from 'react';
import { ESTADOS, EST, estadoAviso, fechasSprintSugeridas, negocioDe, nombreSprintSugerido, seleccionSprint, unicos, type Documento, type OpcionesSprint } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { colorEstado } from '../original/piezas';
import { t, tx } from '../estado/idioma';
import { Dialogo } from './Dialogo';


/** Nuevo sprint: copia las actividades elegidas a un archivo nuevo (el actual no se modifica) */
export function DialogoSprint({ doc, archivo, hoy, onCrear, onCerrar }: { doc: Documento; archivo: string; hoy: string; onCrear(o: OpcionesSprint): void; onCerrar(): void }) {
  const fechas = fechasSprintSugeridas(doc.meta, hoy), negocios = useMemo(() => unicos(doc.actividades.map(negocioDe)), [doc]);
  const [nombre, setNombre] = useState(nombreSprintSugerido(doc.meta.proyecto, archivo)), [inicio, setInicio] = useState(fechas.inicio), [fin, setFin] = useState(fechas.fin);
  const [estados, setEstados] = useState<string[]>(['Backlog', 'Planeado', 'En progreso']), [negs, setNegs] = useState<string[]>(negocios);
  const [notas, setNotas] = useState(true), [avisos, setAvisos] = useState(true), [quitarFechas, setQuitarFechas] = useState(false), [reiniciar, setReiniciar] = useState(false);
  const o: OpcionesSprint = { nombre: nombre.trim(), inicio, fin, estados, negocios: negs, notas, avisos, quitarFechas, reiniciar };
  const l = seleccionSprint(doc, o), nNotas = doc.notas.filter(x => l.some(a => a.id === x.act)).length, nAvisos = doc.avisos.filter(a => estadoAviso(a, hoy) === 'vigente').length;
  const alt = (lista: string[], v: string) => (lista.includes(v) ? lista.filter(x => x !== v) : [...lista, v]);
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inicio || !fin) { window.alert(t('Las fechas de inicio y fin de la meta son obligatorias.')); return; }
    if (fin < inicio) { window.alert(t('La meta fin no puede ser anterior a la meta inicio.')); return; }
    if (!l.length && !window.confirm(t('No elegiste ninguna actividad. ¿Crear el sprint vacío?'))) return;
    onCrear(o);
  };
  return (
    <Dialogo id="dlgSprint" onCerrar={onCerrar}>
      <form noValidate onSubmit={enviar}>
        <h2><Ico n="sprint" t={20} /> {t('Nuevo sprint')}</h2>
        <p>{t('Crea un archivo nuevo con las actividades que elijas de este. El archivo actual no se modifica.')}</p>
        <div className="grid">
          <label className="todo">{t('Nombre del proyecto o sprint')}<input value={nombre} autoFocus onChange={e => setNombre(e.target.value)} /></label>
          <label><span>{t('Meta inicio')} <b>*</b></span><input type="date" value={inicio} onChange={e => setInicio(e.target.value)} /></label>
          <label><span>{t('Meta fin')} <b>*</b></span><input type="date" value={fin} onChange={e => setFin(e.target.value)} /></label>
        </div>
        <div className="s-sec"><div className="s-tit">{t('Copiar las actividades en estado')}</div>
          <div className="s-checks">{ESTADOS.map(e => (
            <label key={e} className="check s-ck"><input type="checkbox" checked={estados.includes(e)} onChange={() => setEstados(alt(estados, e))} /><span className={`chip es-${colorEstado(e)}`}>{t(e)}</span><span className="nd">{doc.actividades.filter(a => EST(a) === e).length}</span></label>))}</div></div>
        <div className="s-sec"><div className="s-tit">{t('De los negocios')} <button type="button" className="s-todos" onClick={() => setNegs(negocios)}>{t('Todos')}</button><button type="button" className="s-todos" onClick={() => setNegs([])}>{t('Ninguno')}</button></div>
          <div className="s-checks">{negocios.map(n => (
            <label key={n} className="check s-ck"><input type="checkbox" checked={negs.includes(n)} onChange={() => setNegs(alt(negs, n))} />{n}<span className="nd">{doc.actividades.filter(a => negocioDe(a) === n).length}</span></label>))}</div></div>
        <div className="s-sec"><div className="s-tit">{t('Opciones')}</div><div className="s-opc">
          <label className="check"><input type="checkbox" checked={notas} onChange={e => setNotas(e.target.checked)} /> {t('Copiar sus notas')}</label>
          {nAvisos > 0 && <label className="check"><input type="checkbox" checked={avisos} onChange={e => setAvisos(e.target.checked)} /> {t('Copiar los avisos vigentes del equipo')} <span className="nd">({nAvisos})</span></label>}
          <label className="check"><input type="checkbox" checked={quitarFechas} onChange={e => setQuitarFechas(e.target.checked)} /> {t('Quitar fechas de inicio y fin para volver a planearlas')}</label>
          <label className="check"><input type="checkbox" checked={reiniciar} onChange={e => setReiniciar(e.target.checked)} /> {t('Regresar las "En progreso" a "Planeado"')}</label></div></div>
        <div className="s-resumen">{l.length
          ? <><Ico n="check" t={14} /> {nNotas > 0 && notas ? tx('Se copiarán {a} y {n}.', { a: <b>{t('{n} {n|actividad|actividades}', { n: l.length })}</b>, n: <b>{t('{n} {n|nota|notas}', { n: nNotas })}</b> }) : tx('Se copiarán {a}.', { a: <b>{t('{n} {n|actividad|actividades}', { n: l.length })}</b> })} {ESTADOS.map(e => ({ e, k: l.filter(a => EST(a) === e).length })).filter(x => x.k).map((x, i) => <span key={x.e}>{i > 0 && ' · '}<span className={`es-${colorEstado(x.e)}`}>{t(x.e)}: {x.k}</span></span>)}</>
          : <><Ico n="alerta" t={14} /> {t('No se copiará ninguna actividad: el sprint empezará vacío.')}</>}</div>
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}><Ico n="x" /> {t('Cancelar')}</button><button type="submit" className="prim"><Ico n="check" /> {t('Crear sprint')}</button></div></div>
      </form>
    </Dialogo>
  );
}
