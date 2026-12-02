import { useMemo, useRef, useState } from 'react';
import { CAMPOS_CSV, PLANTILLA_CSV, filasImportar, mapaInicial, parseCSV, unicos, type Documento, type FilaImp, type Mapa } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { ChipEstado, EtqPill, Fecha, PriBadge, TamBadge } from '../original/piezas';
import { t, tx } from '../estado/idioma';
import { Dialogo } from './Dialogo';

/** Importar desde Excel o CSV: elegir archivo o pegar celdas, mapear columnas, revisar y cargar */
export function DialogoImportar({ doc, editando, onImportar, onCerrar }: { doc: Documento; editando: boolean; onImportar(filas: FilaImp[], mapa: Mapa): void; onCerrar(): void }) {
  const [filas, setFilas] = useState<string[][] | null>(null);
  const [mapa, setMapa] = useState<Mapa>({});
  const [encab, setEncab] = useState(true), [modo, setModo] = useState<'agregar' | 'actualizar'>('agregar'), [negDef, setNegDef] = useState('');
  const [nombre, setNombre] = useState(''), [pegado, setPegado] = useState('');
  const archivo = useRef<HTMLInputElement>(null), temp = useRef<ReturnType<typeof setTimeout>>();

  const cargar = (txt: string) => {
    const f = parseCSV(txt);
    if (!f.length) { window.alert(t('No se encontraron datos.')); return; }
    const r = mapaInicial(f); setFilas(f); setMapa(r.mapa); setEncab(r.conEncabezado);
  };
  const elegir = async (f: File) => {
    let txt = await f.text();
    if (/�/.test(txt)) { try { txt = new TextDecoder('windows-1252').decode(await f.arrayBuffer()); } catch { /* se deja como está */ } }   // CSV de Excel sin UTF-8
    setNombre(f.name); setPegado(''); cargar(txt);
  };
  const previa = useMemo(() => (filas ? filasImportar(doc, filas, mapa, { encabezado: encab, modo, negocioDefecto: negDef }) : []), [doc, filas, mapa, encab, modo, negDef]);
  const cuenta = (a: FilaImp['accion']) => previa.filter(r => r.accion === a).length, conAviso = previa.filter(r => r.avisos.length).length, n = cuenta('agregar') + cuenta('actualizar');
  const nCols = filas ? Math.max(...filas.map(f => f.length)) : 0, enc = filas?.[0] ?? [];
  const nombreCol = (i: number) => (encab ? `${enc[i] || t('Columna {n}', { n: i + 1 })}` : t('Columna {n} ({e})', { n: i + 1, e: (enc[i] || '').slice(0, 18) }));
  const vista = previa.slice(0, 200);
  const descargarPlantilla = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([PLANTILLA_CSV], { type: 'text/csv' })); a.download = 'plantilla-actividades.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

  return (
    <Dialogo id="dlgImp" className="grande" onCerrar={onCerrar}>
      <div className="rep-barra"><strong><Ico n="subir" t={18} /> {t('Importar actividades')}</strong><div className="barra"><button onClick={descargarPlantilla}><Ico n="descargar" /> {t('Descargar plantilla')}</button><button onClick={onCerrar}><Ico n="x" /> {t('Cerrar')}</button></div></div>
      <div className="contenido" id="impCont">
        <div className="imp-origen">
          <div className="imp-op"><b>{t('1. Elige el archivo')}</b>
            <p className="nd">{tx('Un {c} guardado desde Excel (Archivo → Guardar como → CSV UTF-8). Se aceptan comas, punto y coma o tabuladores.', { c: <code>.csv</code> })}</p>
            <button className="prim" onClick={() => archivo.current?.click()}><Ico n="archivo" /> {t('Elegir archivo .csv')}</button>
            <input ref={archivo} type="file" accept=".csv,.txt,text/csv" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void elegir(f); e.target.value = ''; }} />
            <span className="nd"> {nombre}</span></div>
          <div className="imp-o">{t('o')}</div>
          <div className="imp-op"><b>{t('…o pega las celdas copiadas de Excel')}</b>
            <textarea rows={5} value={pegado} placeholder={t('Selecciona las celdas en Excel (con la fila de encabezados), cópialas con Ctrl+C y pégalas aquí con Ctrl+V')}
              onChange={e => { const v = e.target.value; setPegado(v); clearTimeout(temp.current); temp.current = setTimeout(() => { if (v.trim()) { setNombre(''); cargar(v); } }, 300); }} /></div>
        </div>
        {filas && (
          <div>
            <h3>{t('2. Indica qué columna corresponde a cada campo')}</h3>
            <div className="imp-opciones">
              <label className="check"><input type="checkbox" checked={encab} onChange={e => setEncab(e.target.checked)} /> {t('La primera fila tiene los nombres de las columnas')}</label>
              <label className="check"><input type="radio" name="impModo" checked={modo === 'agregar'} onChange={() => setModo('agregar')} /> {t('Agregar todas como actividades nuevas')}</label>
              <label className="check"><input type="radio" name="impModo" checked={modo === 'actualizar'} onChange={() => setModo('actualizar')} /> {t('Actualizar las que coincidan por ID y agregar el resto')}</label>
              <label className="imp-neg">{t('Negocio para las filas que no traigan uno')} <input list="listaNegImp" placeholder={t('(opcional)')} value={negDef} onChange={e => setNegDef(e.target.value)} /></label>
              <datalist id="listaNegImp">{unicos(doc.actividades.map(a => a.negocio)).map(x => <option key={x} value={x} />)}</datalist>
            </div>
            <div className="imp-mapa">{CAMPOS_CSV.map(c => (
              <label key={c.k}><span>{t(c.t)}{c.req && <b> *</b>}{c.ayuda && <span className="nd"> · {t(c.ayuda)}</span>}</span>
                <select value={mapa[c.k] ?? ''} onChange={e => setMapa(m => { const x = { ...m }; if (e.target.value === '') delete x[c.k]; else x[c.k] = +e.target.value; return x; })}>
                  <option value="">{t('— no importar —')}</option>{Array.from({ length: nCols }, (_, i) => <option key={i} value={i}>{nombreCol(i)}</option>)}</select></label>))}</div>
            <h3>{t('3. Revisa antes de importar')}</h3>
            <div className="imp-resumen">
              <span className="t-ok"><Ico n="mas" t={14} /> {t('{n} {n|nueva|nuevas}', { n: cuenta('agregar') })}</span>
              {cuenta('actualizar') > 0 && <span className="t-warn"><Ico n="lapiz" t={14} /> {t('{n} {n|se actualizará|se actualizarán}', { n: cuenta('actualizar') })}</span>}
              {cuenta('omitir') > 0 && <span className="t-dan"><Ico n="alerta" t={14} /> {t('{n} {n|fila se omitirá|filas se omitirán}', { n: cuenta('omitir') })}</span>}
              {conAviso > 0 && <span className="nd">{t('{n} {n|fila con aviso|filas con avisos}', { n: conAviso })}</span>}
            </div>
            <div className="scroll"><table className="imp-tabla"><thead><tr><th>{t('Fila')}</th><th /><th>{t('Negocio')}</th><th>{t('Actividad')}</th><th>{t('Prioridad')}</th><th>{t('Tamaño')}</th><th>{t('Responsable')}</th><th>{t('Inicio')}</th><th>{t('Fin')}</th><th>{t('Estado')}</th><th>{t('Observaciones')}</th></tr></thead><tbody>
              {vista.map(r => (
                <tr key={r.fila} className={`imp-${r.accion}`}><td className="nd">{r.fila}</td>
                  <td>{r.accion === 'omitir' ? <span className="t-dan" title={t('Se omitirá')}><Ico n="x" t={14} /></span> : r.accion === 'actualizar' ? <span className="t-warn" title={t('Actualizará #{id}', { id: r.id ?? '' })}>#{r.id}</span> : <span className="t-ok" title={t('Nueva')}><Ico n="mas" t={14} /></span>}</td>
                  <td>{r.a.negocio || '—'}</td><td className="txt">{r.a.actividad || '—'}{r.a.etiquetas.length > 0 && <span className="etqs">{r.a.etiquetas.map(x => <EtqPill key={x} t={x} doc={doc} />)}</span>}</td>
                  <td><PriBadge p={r.a.prioridad ?? ''} /></td><td><TamBadge t={r.a.tamano ?? ''} /></td><td>{r.a.responsable || '—'}</td><td><Fecha d={r.a.inicio ?? ''} /></td><td><Fecha d={r.a.fin ?? ''} /></td>
                  <td><ChipEstado e={r.a.estado} /></td><td className={r.errores.length ? 't-dan' : 't-warn'}>{[...r.errores, ...r.avisos].join('; ')}</td></tr>))}</tbody></table>
              {previa.length > vista.length && <p className="nd">{t('Se muestran las primeras {a} de {b} filas.', { a: vista.length, b: previa.length })}</p>}</div>
          </div>
        )}
      </div>
      {filas && (
        <div className="rep-barra imp-pie">
          <span className="nd">{mapa.actividad == null ? t('Elige qué columna tiene la actividad.') : editando ? t('Se guardará en el archivo al momento.') : t('Al importar se tomará el archivo para editarlo.')}</span>
          <div className="barra"><button onClick={onCerrar}><Ico n="x" /> {t('Cancelar')}</button>
            <button className="prim" disabled={!n || mapa.actividad == null} onClick={() => onImportar(previa, mapa)}><Ico n="subir" /> {n ? t('Importar {n} {n|actividad|actividades}', { n }) : t('Importar')}</button></div>
        </div>
      )}
    </Dialogo>
  );
}
