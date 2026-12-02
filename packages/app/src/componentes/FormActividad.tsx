import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EST, ESTADOS, PRIORIDADES, REPITE, TAMANOS, actividadNueva, avanceSubs, cerrada, colorEtq, conEstado, creaCiclo, dependientesDe, descRepite, deps, etqs,
  hitoCompatible, hoy, leerEtqs, limpiaEtq, limpiaSub, negocioDe, nomCorto, normaliza, pendientesAlMover, todasEtq, unicos, type Actividad, type Documento, type Estado, type Prioridad, type Repite, type Tamano,
} from '@mdexa/core';
import { Ico } from '../original/iconos';
import { CampoTit, Opciones } from './Campos';
import { IcoPri, IcoTam, colorEstado } from '../original/piezas';
import { t as tr, tx, useIdioma } from '../estado/idioma';

/** Datos de la actividad que se está duplicando */
export type Copia = Omit<Actividad, 'id'> & { de: number; negocioOrigen: string; nombreOrigen: string };
export interface Preset { negocio?: string; responsable?: string; fin?: string; copia?: Copia }
interface Props {
  doc: Documento; id: number | null; preset?: Preset; nNotas?: number;
  onCerrar(): void; /** En el Portafolio devuelve una promesa: si resuelve false el guardado falló y el formulario sigue abierto con lo escrito */ onGuardar(fn: (d: Documento) => Documento): void | Promise<boolean>; onEliminar(id: number): void; onDuplicar?(id: number): void; /** Portafolio: pasar la actividad a otro proyecto */ onMover?(id: number): void; /** Portafolio: motivo por el que las imágenes no están disponibles aquí */ sinImagenes?: string; onNotas(id: number): void; onImagenes(id: number): void; nImgs?: number; onHistorial(id: number): void;
}

const separarLineas = (txt: string) => txt.split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim()).filter(Boolean);

/** Ventana de actividad: negocio y responsable son combos con alta libre (se elige uno existente o se escribe uno nuevo) */
export function FormActividad({ doc, id, preset = {}, nNotas = 0, onCerrar, onGuardar, onEliminar, onNotas, onImagenes, nImgs = 0, onHistorial, onDuplicar, onMover, sinImagenes }: Props) {
  useIdioma();
  const dlg = useRef<HTMLDialogElement>(null);
  const a = id ? doc.actividades.find(x => x.id === id) ?? null : null;
  const [copia, setCopia] = useState(preset.copia);
  const origen = a ?? preset.copia;
  const [f, setF] = useState(() => ({
    negocio: origen?.negocio ?? preset.negocio ?? '', actividad: origen?.actividad ?? '', responsable: origen?.responsable ?? preset.responsable ?? '', tamano: origen?.tamano ?? '',
    inicio: origen?.inicio ?? '', fin: origen?.fin ?? preset.fin ?? '', estado: (a ? EST(a) : preset.copia?.estado ?? 'Backlog') as Estado, terminada: a?.terminada ?? '', prioridad: origen?.prioridad ?? '',
    repite: origen?.repite ?? '' as Repite | '',
  }));
  const [etiquetas, setEtiquetas] = useState<string[]>(origen ? [...etqs(origen as Actividad)] : []);
  const [depende, setDepende] = useState<number[]>(origen ? [...deps(doc.actividades, origen as Actividad)] : []);
  const [subs, setSubs] = useState(origen?.subtareas?.map(x => ({ ...x })) ?? []);
  const [etqTxt, setEtqTxt] = useState(''), [depTxt, setDepTxt] = useState(''), [subTxt, setSubTxt] = useState('');
  const [varias, setVarias] = useState<{ lineas: string[]; seguir: boolean } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(x => ({ ...x, [k]: v }));

  useEffect(() => { dlg.current?.showModal(); }, []);

  const negocios = useMemo(() => unicos(doc.actividades.map(x => x.negocio)), [doc]);
  const responsables = useMemo(() => unicos(doc.actividades.map(x => x.responsable)), [doc]);
  const todasE = useMemo(() => todasEtq(doc.actividades), [doc]);
  const otras = doc.actividades.filter(x => x.id !== id && !depende.includes(x.id)).sort((x, y) => x.id - y.id);
  const quienesDependen = id ? dependientesDe(doc.actividades, id) : [];
  const term = f.estado === 'Terminado';
  const nuevoResp = !!f.responsable.trim() && !responsables.some(r => normaliza(r) === normaliza(f.responsable));

  const agregarEtq = () => {
    const t = limpiaEtq(etqTxt); setEtqTxt('');
    if (t && !etiquetas.some(x => normaliza(x) === normaliza(t))) setEtiquetas([...etiquetas, todasE.find(x => normaliza(x) === normaliza(t)) || t]);
  };
  const agregarDep = (): boolean => {
    const t = depTxt.trim(); if (!t) return true;
    let n = +((t.match(/^#?\s*(\d+)/) || [])[1] || 0);
    if (!n) { const m = doc.actividades.filter(x => normaliza(nomCorto(x)).includes(normaliza(t))); if (m.length === 1) n = m[0].id; }
    const d = doc.actividades.find(x => x.id === n);
    if (!d) { window.alert(tr('No encontré la actividad "{t}". Escribe su número, por ejemplo #9.', { t })); return false; }
    if (n === id) { window.alert(tr('Una actividad no puede depender de sí misma.')); return false; }
    if (id && creaCiclo(doc.actividades, id, n)) { window.alert(tr('#{n} ya depende (directa o indirectamente) de esta actividad, así que no puede ser su antecesora.', { n })); return false; }
    if (!depende.includes(n)) setDepende([...depende, n]);
    setDepTxt(''); return true;
  };
  const agregarSubs = (texto: string) => {
    const l = texto.split(/\r?\n/).map(t => limpiaSub(t.replace(/^\s*([-*•]|\[[ xX]?\]|\d+[.)])\s*/, ''))).filter(Boolean);
    if (l.length) setSubs(s => [...s, ...l.map(t => ({ t, ok: false }))]);
    return l.length;
  };

  /** Para avisar si se va a duplicar con cambios sin guardar */
  const foto = JSON.stringify([f, etiquetas, depende, subs]);
  const [fotoInicial] = useState(foto);
  const pedirCopia = () => {
    if (!a) return;
    if ((foto !== fotoInicial || etqTxt.trim() || depTxt.trim() || subTxt.trim()) && !window.confirm(tr('Los cambios sin guardar de #{id} no se copiarán y se perderán. ¿Duplicar de todos modos?', { id: a.id }))) return;
    onDuplicar?.(a.id);
  };

  /** Valida y arma el cambio; si el texto trae varias líneas, primero pregunta si son varias actividades */
  const guardar = (seguir: boolean, forzar?: 'una' | 'varias') => {
    const negocio = f.negocio.trim(), texto = f.actividad.trim();
    if (!negocio) { window.alert(tr('El negocio es obligatorio.')); return; }
    if (!texto) { window.alert(tr('Escribe al menos una actividad.')); return; }
    agregarEtq(); if (!agregarDep()) return;
    if (f.inicio && f.fin && f.fin < f.inicio) { window.alert(tr('La fecha fin no puede ser anterior a la fecha inicio.')); return; }
    const base = a ?? ({ ...actividadNueva(doc, { actividad: texto }), id: -1 });
    const pend = pendientesAlMover(doc.actividades, { ...base, depende }, f.estado);
    if (pend.length && !window.confirm(tr('"{a}" depende de:\n\n{l}\n\n{n|Esa actividad aún no termina|Esas actividades aún no terminan}. ¿Pasarla a {e} de todos modos?', { a: texto.split('\n')[0]!, l: pend.map(d => `• #${d.id} ${nomCorto(d)} (${tr(EST(d))})`).join('\n'), n: pend.length, e: tr(f.estado) }))) return;
    const lineas = separarLineas(texto);
    if (lineas.length > 1 && !forzar) { setVarias({ lineas, seguir }); return; }
    // La copia que se cambió de negocio no necesita el «(copia)» que se le puso en el original
    const textos = forzar === 'varias' ? lineas : [copia && negocio !== copia.negocioOrigen && texto === copia.actividad.trim() ? copia.nombreOrigen : texto.replace(/\n\s*\n+/g, '\n')];
    const hito = copia?.hito ? doc.hitos.find(h => h.id === copia.hito && hitoCompatible(h, negocio))?.id : undefined;
    const subsF = subs.map(x => ({ t: limpiaSub(x.t), ok: !!x.ok })).filter(x => x.t);
    const etqF = [...new Set([...etiquetas, ...leerEtqs(etqTxt)])];
    const comunes = { negocio, responsable: f.responsable.trim(), inicio: f.inicio, fin: f.fin, tamano: f.tamano, prioridad: f.prioridad, repite: f.repite };
    const r = onGuardar(d => {
      let acts = [...d.actividades];
      textos.forEach((t, i) => {
        const datos: Partial<Actividad> = { ...comunes, ...(hito ? { hito } : {}), actividad: t, etiquetas: [...etqF], depende: [...depende], ...(subsF.length ? { subtareas: subsF.map(x => ({ ...x })) } : {}) };
        if (i === 0 && id) acts = acts.map(x => { if (x.id !== id) return x; const { subtareas: _s, ...resto } = x; void _s; return conEstado({ ...resto, ...datos } as Actividad, f.estado, f.terminada); });
        else acts.push(conEstado(actividadNueva({ ...d, actividades: acts }, { ...datos, actividad: t }), f.estado, f.terminada));
      });
      return { ...d, actividades: acts };
    });
    const terminar = () => { if (seguir) {
      setF(x => ({ ...x, actividad: '', inicio: '', fin: '', tamano: '', estado: 'Backlog', terminada: '', repite: '' }));
      setDepende([]); setSubs([]); setVarias(null); setCopia(undefined);
    } else onCerrar(); };
    if (r && typeof r.then === 'function') void r.then(ok => { if (ok !== false) terminar(); }); else terminar();
  };

  const enter = (e: React.KeyboardEvent, fn: () => void) => { if ((e.key === 'Enter' && !e.ctrlKey && !e.metaKey) || e.key === ',') { e.preventDefault(); e.stopPropagation(); fn(); } };

  return (
    <>
      <dialog ref={dlg} id="dlgAct" onClose={onCerrar} onCancel={e => { if (varias) e.preventDefault(); }}>
        <form noValidate onSubmit={e => { e.preventDefault(); guardar(((e.nativeEvent as SubmitEvent).submitter as HTMLElement | null)?.id === 'btnOtra'); }}
          onKeyDown={e => {
            if (e.key !== 'Enter') return;
            if (e.ctrlKey || e.metaKey) { e.preventDefault(); guardar(false); } else if ((e.target as HTMLInputElement).type === 'radio') e.preventDefault();
          }}>
          <h2><Ico n={a ? 'lapiz' : 'mas'} t={20} /> {a ? <>{tr('Editar actividad')} <span className="nd">#{a.id}</span></> : copia ? <>{tr('Nueva actividad')} <span className="nd">{tr('copia de #{n}', { n: copia.de })}</span></> : tr('Nueva actividad')}</h2>
          <div className="grid">
            <label className="todo"><CampoTit ico="lista" req>{tr('Actividad')}</CampoTit>
              <textarea rows={3} placeholder={tr('Escribe una actividad, o pega varias, una por línea')} value={f.actividad} onChange={e => set('actividad', e.target.value)} autoFocus /></label>
            <label><CampoTit ico="tienda" req>{tr('Negocio')}</CampoTit><input list="listaNeg" placeholder={tr('Ej. Tienda Centro')} value={f.negocio} onChange={e => set('negocio', e.target.value)} /></label>
            <label><CampoTit ico="usuario">{tr('Responsable')}</CampoTit><input list="listaResp" placeholder={tr('Elige uno o escribe uno nuevo')} value={f.responsable} onChange={e => set('responsable', e.target.value)} />
              {nuevoResp && <span className="nota-dep">{tr('Se creará «{n}» como responsable nuevo.', { n: f.responsable.trim() })}</span>}</label>
            <div className="campo todo"><CampoTit ico="tablero">{tr('Estado')}</CampoTit>
              <Opciones nombre="fEst" etiqueta="Estado" valor={f.estado} onChange={v => setF(x => ({ ...x, estado: v, terminada: v === 'Terminado' && !x.terminada ? hoy() : x.terminada }))}
                opciones={ESTADOS.map(e => ({ v: e, c: `es-${colorEstado(e)}`, n: tr(e) }))} /></div>
            <div className="campo"><CampoTit ico="prioridad">{tr('Prioridad')}</CampoTit>
              <Opciones nombre="fPri" etiqueta="Prioridad" valor={f.prioridad} onChange={v => set('prioridad', v)}
                opciones={[{ v: '' as const, c: 'nd', n: '—', t: 'Sin prioridad' }, ...(Object.keys(PRIORIDADES) as Prioridad[]).map(p => ({ v: p, c: `pri-${p}`, n: <><IcoPri p={p} />{tr(p)}</>, t: PRIORIDADES[p].d }))]} /></div>
            <div className="campo"><CampoTit ico="carga">{tr('Tamaño')}</CampoTit>
              <Opciones nombre="fTam" etiqueta="Tamaño" valor={f.tamano} onChange={v => set('tamano', v)}
                opciones={[{ v: '' as const, c: 'nd', n: '—', t: 'Sin tamaño' }, ...(Object.keys(TAMANOS) as Tamano[]).map(k => ({ v: k, c: `tam-${k}`, n: k, t: TAMANOS[k].txt }))]} />
              {f.tamano === 'XL' ? <span className="nota-xl">{tr('Una actividad XL debería partirse. Puedes escribir sus partes una por línea y elegir "Son varias actividades".')}</span>
                : f.tamano ? <span className={`nota-tam tam-${f.tamano}`}><IcoTam t={f.tamano} /> <span className="nd">{tr(TAMANOS[f.tamano].txt)}</span></span> : null}</div>
            <label><CampoTit ico="calendario">{tr('Fecha inicio')}</CampoTit><input type="date" value={f.inicio} onChange={e => set('inicio', e.target.value)} /></label>
            <label><CampoTit ico="calendario">{tr('Fecha fin')}</CampoTit><input type="date" value={f.fin} onChange={e => set('fin', e.target.value)} /></label>
            <label><CampoTit ico="repetir">{tr('Se repite')}</CampoTit><select value={f.repite} onChange={e => set('repite', e.target.value as Repite | '')}>
              <option value="">{tr('No se repite')}</option>{Object.entries(REPITE).map(([k, n]) => <option key={k} value={k}>{tr(n)}</option>)}</select>
              <span className="nota-dep">{f.repite ? tr('{d}. Al terminarla se crea sola la siguiente.', { d: descRepite({ fin: f.fin, inicio: f.inicio } as Actividad, f.repite) + (f.fin || f.inicio ? '' : ' ' + tr('(según la fecha de terminación)')) }) : ''}</span></label>
            {term && <label><CampoTit ico="check">{tr('Fecha en que se terminó')}</CampoTit><input type="date" value={f.terminada} onChange={e => set('terminada', e.target.value)} /></label>}
            <div className="todo f-subs"><span className="f-subs-cab"><Ico n="checklist" t={14} /> {tr('Subtareas')} <span className="nd">{subs.length ? `${avanceSubs({ subtareas: subs } as Actividad).h}/${subs.length}` : ''}</span></span>
              <div className="sub-lista">{subs.map((x, i) => (
                <div key={i} className={`sub-fila ${x.ok ? 'ok' : ''}`}>
                  <input type="checkbox" checked={x.ok} aria-label={tr('Lista')} onChange={e => setSubs(s => s.map((y, j) => (j === i ? { ...y, ok: e.target.checked } : y)))} />
                  <input className="sub-txt" value={x.t} aria-label={tr('Subtarea')} onChange={e => setSubs(s => s.map((y, j) => (j === i ? { ...y, t: e.target.value } : y)))} />
                  <button type="button" className="etq-x" title={tr('Quitar')} aria-label={tr('Quitar')} onClick={() => setSubs(s => s.filter((_, j) => j !== i))}>×</button></div>))}</div>
              <input placeholder={tr('Agregar subtarea y presionar Enter (puedes pegar varias, una por línea)')} autoComplete="off" value={subTxt} onChange={e => setSubTxt(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); agregarSubs(subTxt); setSubTxt(''); } }}
                onPaste={e => { const t = e.clipboardData.getData('text'); if (/\n/.test(t.trim())) { e.preventDefault(); agregarSubs(t); setSubTxt(''); } }} /></div>
            <label className="todo"><CampoTit ico="cadena">{tr('Depende de')}</CampoTit>
              <div className="etq-input" id="fDep"><span id="fDepChips">{depende.map((n, i) => { const d = doc.actividades.find(x => x.id === n); return (
                <span key={n} className={`dep ${d && cerrada(d) ? 'ok' : 'bloq'}`} title={d ? `${nomCorto(d)} (${tr(EST(d))})` : ''}>#{n}{d ? ' ' + nomCorto(d).slice(0, 32) : ''}
                  <button type="button" className="etq-x" aria-label={tr('Quitar #{n}', { n })} onClick={() => setDepende(depende.filter((_, j) => j !== i))}>×</button></span>); })}</span>
                <input list="listaActs" placeholder={tr('Escribe #número o el nombre de la actividad y presiona Enter')} autoComplete="off" value={depTxt} onChange={e => setDepTxt(e.target.value)}
                  onKeyDown={e => { if ((e.key === 'Enter' && !e.ctrlKey && !e.metaKey) || e.key === ',') { e.preventDefault(); e.stopPropagation(); agregarDep(); } else if (e.key === 'Backspace' && !depTxt && depende.length) setDepende(depende.slice(0, -1)); }}
                  onBlur={() => { if (/^#\d+ /.test(depTxt)) agregarDep(); }} /></div>
              <span className="nota-dep">{quienesDependen.length ? tr('De esta actividad dependen: {l}', { l: quienesDependen.map(x => '#' + x.id + ' ' + nomCorto(x)).join(', ') }) : ''}</span></label>
            <label className="todo"><CampoTit ico="etiqueta">{tr('Etiquetas')}</CampoTit>
              <div className="etq-input" id="fEtq"><span id="fEtqChips">{etiquetas.map((t, i) => (
                <span key={t} className={`etq etq-${colorEtq(t, doc.coloresEtq)}`}>{t}<button type="button" className="etq-x" aria-label={tr('Quitar {t}', { t })} onClick={() => setEtiquetas(etiquetas.filter((_, j) => j !== i))}>×</button></span>))}</span>
                <input list="listaEtq" placeholder={tr('Escribe una etiqueta y presiona Enter')} autoComplete="off" value={etqTxt} onChange={e => setEtqTxt(e.target.value)}
                  onKeyDown={e => { if ((e.key === 'Enter' && !e.ctrlKey && !e.metaKey) || e.key === ',') { e.preventDefault(); e.stopPropagation(); agregarEtq(); } else if (e.key === 'Backspace' && !etqTxt && etiquetas.length) setEtiquetas(etiquetas.slice(0, -1)); }}
                  onBlur={() => { if (todasE.some(t => normaliza(t) === normaliza(etqTxt))) agregarEtq(); }} /></div></label>
          </div>
          <div className="pie pie-act">
            <span className="ayuda">{tx('* Obligatorio · {k} para guardar', { k: <><kbd>Ctrl</kbd>+<kbd>Enter</kbd></> })}</span>
            <div className="barra pie-sec">
              {a && <button type="button" className="peligro solo" title={tr('Eliminar')} aria-label={tr('Eliminar')} onClick={() => onEliminar(a.id)}><Ico n="basura" /></button>}
              {a && <button type="button" id="btnDuplicarForm" onClick={pedirCopia}><Ico n="copiar" /> {tr('Duplicar')}</button>}
              {a && <button type="button" onClick={() => onNotas(a.id)}><Ico n="nota" /> {nNotas ? tr('Notas ({n})', { n: nNotas }) : tr('Notas')}</button>}
              {a && <button type="button" disabled={!!sinImagenes} title={sinImagenes || undefined} onClick={() => onImagenes(a.id)}><Ico n="imagen" /> {nImgs ? tr('Imágenes ({n})', { n: nImgs }) : tr('Imágenes')}</button>}
              {a && <button type="button" onClick={() => onHistorial(a.id)}><Ico n="reloj" /> {tr('Historial')}</button>}
              {a && onMover && <button type="button" id="btnMoverForm" onClick={() => onMover(a.id)}><Ico n="portafolio" /> {tr('Mover a proyecto…')}</button>}
            </div>
            <div className="barra">
              <button type="button" onClick={onCerrar}><Ico n="x" /> {tr('Cancelar')}</button>
              {!a && <button type="submit" id="btnOtra"><Ico n="mas" /> {tr('Guardar y agregar otra')}</button>}
              <button type="submit" className="prim" id="btnGuardarForm"><Ico n="check" /> {tr('Guardar')}</button>
            </div>
          </div>
        </form>
        <datalist id="listaNeg">{negocios.map(n => <option key={n} value={n} />)}</datalist>
        <datalist id="listaResp">{responsables.map(r => <option key={r} value={r} />)}</datalist>
        <datalist id="listaEtq">{todasE.map(t => <option key={t} value={t} />)}</datalist>
        <datalist id="listaActs">{otras.map(x => <option key={x.id} value={`#${x.id} ${nomCorto(x).slice(0, 60)}`} />)}</datalist>
      </dialog>
      {varias && (
        <dialog id="dlgVar" ref={el => { if (el && !el.open) el.showModal(); }} onClose={() => setVarias(null)}>
          <h2>{tr('El texto tiene {n} líneas', { n: varias.lineas.length })}</h2>
          <p>{a ? tr('¿Es una sola actividad, o quieres dividirla? La primera línea reemplaza a la actividad que editas y el resto se agregan nuevas') : tr('¿Es una sola actividad con varias líneas, o son varias actividades?')} ({tr('negocio: {n}', { n: f.negocio.trim() })}{f.responsable.trim() ? ', ' + tr('responsable: {n}', { n: f.responsable.trim() }) : ''}).</p>
          <ol>{varias.lineas.map((l, i) => <li key={i}>{l}</li>)}</ol>
          <div className="barra">
            <button type="button" onClick={() => setVarias(null)}>{tr('Cancelar')}</button>
            <button type="button" onClick={() => guardar(varias.seguir, 'una')}>{tr('Es una sola')}</button>
            <button type="button" className="prim" autoFocus onClick={() => guardar(varias.seguir, 'varias')}>{tr('Son {n} actividades', { n: varias.lineas.length })}</button>
          </div>
        </dialog>
      )}
    </>
  );
}
export { negocioDe };
