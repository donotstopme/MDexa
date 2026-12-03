import { datosAvance, hitosOrdenados, infoHito, previosDe, textoRecorrido, ESTADOS, NOMBRE_APP, ORDEN_TAMANOS, TAMANOS, VERSION_TXT, addDias, dias, negocioT, valorT, quienTermino, resultado, situacion, type ActR, type AnalisisReporte, type BloqueProyecto, type Documento, type Resumen } from '@mdexa/core';
import { GraficaAvance, LeyendaAvance, ResumenAvance, TablaAvance } from './GraficaAvance';
import { TamBadge, colorEstado, fmtHora, fmtTxt, regional } from '../original/piezas';
import { t } from '../estado/idioma';

const dd = (n: number) => t('{n} {n|día|días}', { n });
const Pct = ({ p }: { p: number }) => <div className="pct"><div className="bar"><div className="f-verde" style={{ width: `${p}%` }} /></div><span>{p}%</span></div>;

function TablaResumen({ titulo, lista, col }: { titulo: string; lista: Resumen[]; col: string }) {
  return (
    <>
      <h2>{t(titulo)}</h2>
      <div className="scroll"><table>
        <thead><tr><th>{t(col)}</th><th className="num">{t('Asignadas')}</th><th className="num">{t('Terminadas')}</th><th className="num">{t('A tiempo')}</th><th className="num">{t('Con retraso')}</th><th className="num">{t('En progreso')}</th><th className="num">{t('Planeadas')}</th><th className="num">{t('Backlog')}</th><th className="num">{t('Canceladas')}</th><th className="num">{t('Vencidas')}</th><th>{t('Cumplimiento')}</th></tr></thead>
        <tbody>{lista.map(r => (
          <tr key={r.k}><td>{valorT(r.k)}</td><td className="num">{r.total}</td><td className="num t-ok">{r.comp}</td><td className="num">{r.aTiempo}</td><td className={`num ${r.retraso ? 't-dan' : ''}`}>{r.retraso}</td>
            <td className="num">{r.prog}</td><td className="num">{r.plan}</td><td className="num">{r.porIni}</td><td className="num">{r.canc}</td><td className={`num ${r.venc ? 't-dan' : ''}`}>{r.venc}</td><td><Pct p={r.pct} /></td></tr>))}</tbody>
      </table></div>
    </>
  );
}

/** Portafolio: un bloque por proyecto (avance, vencidas, bloqueadas, hitos y próximos pasos), con el color del proyecto */
function BloquesProyectos({ bloques, h }: { bloques: BloqueProyecto[]; h: string }) {
  const tile = (n: number | string, l: string, cls = '') => <div className={`tile ${cls}`}><div className="n">{n}</div><div className="l">{l}</div></div>;
  return (
    <>
      <h2>{t('Por proyecto')}</h2>
      <p className="sub" style={{ margin: '0 0 8px' }}>{t('El resumen general de arriba suma todos los proyectos; cada bloque es un proyecto por separado.')}</p>
      <div className="pf-rep-proy">{bloques.map(b => {
        const r = b.resumen, c = r.conteos;
        return (
          <section key={b.clave} className={`pf-bloque pfc${b.color}`} data-proyecto={b.nombre}>
            <h3><i className="pf-pt" />{b.nombre}{r.ritmo && <span className={`chip ${r.ritmo.cls}`}>{r.ritmo.txt}</span>}</h3>
            {r.metaFin && <div className="sub">{t('Meta')}: {fmtTxt(r.metaInicio)} → {fmtTxt(r.metaFin)}{r.tiempoPct !== null && ` · ${t('Tiempo transcurrido')} ${r.tiempoPct}%`}</div>}
            <div className="tiles">
              {tile(`${r.avance.pct}%`, t('Avance · {a} de {b}', { a: r.avance.terminadas, b: r.avance.medibles }), 'verde')}{tile(c.total, t('Actividades'))}{tile(c.enProgreso, t('En progreso'), 'amar')}
              {tile(b.vencidas.length, t('Vencidas'), b.vencidas.length ? 'rojo' : '')}{tile(b.bloqueadas.length, t('Bloqueadas'), b.bloqueadas.length ? 'amar' : '')}
            </div>
            <div className="bar"><div className="f-verde" style={{ width: `${r.avance.pct}%` }} /></div>
            {(() => { const av = b.doc ? datosAvance(b.doc, 'act', h) : null; return av && av.total > 0 ? <div className="av-graf"><GraficaAvance d={av} compacta /></div> : null; })()}
            {r.proximosHitos.length > 0 && <><h4>{t('Hitos')}</h4><ul>{r.proximosHitos.map(x => <li key={x.id}><b>{x.nombre}</b> <span className="sub">· {fmtTxt(x.fecha) || t('sin fecha')} · <span className={({ Cumplido: 't-ok', 'En tiempo': 't-mut', 'En riesgo': 't-warn', Vencido: 't-dan' } as const)[x.estado]}>{t(x.estado)}</span> · {x.pct}%</span></li>)}</ul></>}
            {b.proximas.length > 0 ? <><h4>{t('Próximos pasos')}</h4><ul>{b.proximas.map(a => { const s = situacion(a, h); return <li key={a.id}>{a.actividad.split('\n')[0]} <span className="sub">{a.responsable ? `— ${a.responsable} ` : ''}· {fmtTxt(a.fin) || t('sin fecha fin')} · <span className={s.cls}>{s.txt}</span></span></li>; })}</ul></>
              : <p className="vacio">{t('No hay actividades pendientes.')}</p>}
          </section>
        );
      })}</div>
    </>
  );
}

/** Contenido del reporte: el mismo se muestra en la ventana, se imprime y se descarga como .html */
export function ReporteContenido({ doc, x, usuario, archivo, proyectos, ahora = new Date() }: { doc: Documento; x: AnalisisReporte; usuario: string; archivo: string; /** Portafolio: bloques por proyecto después del resumen global */ proyectos?: BloqueProyecto[]; ahora?: Date }) {
  const meta = doc.meta, tm = x.tiempo, h = x.h, avance = datosAvance(doc, 'act', h);
  const tile = (n: number | string, l: string, cls = '') => <div className={`tile ${cls}`}><div className="n">{n}</div><div className="l">{l}</div></div>;
  const chipEst = (a: ActR) => <span className={`es-${colorEstado(a.est)}`}>{t(a.est)}</span>;
  const rec = doc.notas.filter(n => x.acts.some(a => a.id === n.act) && n.fecha >= addDias(h, -14)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const Ta = ({ a }: { a: ActR }) => <TamBadge t={a.tamano} />;
  return (
    <>
      <h1>{meta.proyecto || t('Reporte de actividades')}</h1>
      <div className="sub">{meta.proyecto ? t('Reporte de actividades') + ' · ' : ''}{usuario ? t('Generado el {f} por {u}', { f: ahora.toLocaleString(regional(), { dateStyle: 'long', timeStyle: 'short' }), u: usuario }) : t('Generado el {f}', { f: ahora.toLocaleString(regional(), { dateStyle: 'long', timeStyle: 'short' }) })}{archivo ? ' · ' + archivo : ''} · {NOMBRE_APP} v{VERSION_TXT}</div>

      <h2>{t('Resumen general')}</h2>
      {tm ? <>
        <p style={{ margin: '0 0 4px' }}><b>{t('Meta')}:</b> {fmtTxt(meta.inicio)} → {fmtTxt(meta.fin)} ({dd(tm.totalD)}).{' '}
          {!tm.iniciada ? t('Inicia en {d}.', { d: dd(dias(h, meta.inicio)) }) : tm.terminada ? t('Terminó hace {d}.', { d: dd(dias(meta.fin, h)) }) : t('Van {a}, quedan {b}.', { a: dd(tm.trans), b: dd(Math.max(dias(h, meta.fin), 0)) })}
          {x.ritmo && <> <span className={`chip ${x.ritmo.cls}`}>{x.ritmo.txt}</span></>}</p>
        {x.ritmo && <div className="sub">{x.ritmo.det}</div>}
      </> : <p className="vacio">{t('El archivo no tiene meta definida.')}</p>}
      <div className="tiles">
        {tile(x.total, t('Actividades'))}{tile(x.terminadas, t('Terminadas · {p}%', { p: x.pctAv }), 'verde')}{tile(x.cuenta['En progreso'], t('En progreso'), 'amar')}{tile(x.cuenta.Planeado, t('Planeadas'), 'azul')}
        {tile(x.cuenta.Backlog, t('Backlog · no cuentan en métricas'), 'gris')}{tile(x.canc.length, t('Canceladas'), 'rojo')}{tile(x.venc.length, t('Vencidas'), x.venc.length ? 'rojo' : '')}
        {tile(x.conRetrasoL.length, t('Terminadas con retraso'), x.conRetrasoL.length ? 'rojo' : '')}
      </div>
      {x.total > 0 && <>
        <div className="bar" style={{ height: 14 }}>{ESTADOS.map(e => (x.cuenta[e] ? <div key={e} className={`f-${colorEstado(e)}`} style={{ width: `${x.cuenta[e] * 100 / x.total}%` }} /> : null))}</div>
        <div className="leyenda">{ESTADOS.map(e => <span key={e}><i className={`f-${colorEstado(e)}`} />{t(e)}: {x.cuenta[e]}</span>)}</div>
      </>}
      {tm && <div className="dos">
        <div><div className="fila-p"><span>{t('Tiempo transcurrido de la meta')}</span><span>{tm.pct}%</span></div><div className="bar"><div className="f-azul" style={{ width: `${tm.pct}%` }} /></div></div>
        <div><div className="fila-p"><span>{t('Actividades terminadas (sin backlog ni canceladas)')}</span><span>{x.pctAv}%</span></div><div className="bar"><div className="f-verde" style={{ width: `${x.pctAv}%` }} /></div></div></div>}

      {proyectos && proyectos.length > 0 && <BloquesProyectos bloques={proyectos} h={h} />}

      {avance && avance.total > 0 && <>
        <h2>{t('Avance acumulado contra la meta')}</h2><p style={{ margin: '0 0 8px' }}><ResumenAvance d={avance} /></p><LeyendaAvance d={avance} />
        <div className="av-graf"><GraficaAvance d={avance} /></div><h3>{t('Por semana')}</h3><div className="scroll"><TablaAvance d={avance} /></div></>}

      {!!doc.hitos.length && <>
        <h2>{t('Hitos')}</h2>
        <div className="scroll"><table><thead><tr><th>{t('Fecha')}</th><th>{t('Hito')}</th><th>{t('Negocios')}</th><th className="num">{t('Actividades terminadas')}</th><th className="num">{t('Avance')}</th><th>{t('Estado')}</th><th>{t('Detalle')}</th><th>{t('Depende de')}</th><th>{t('Cambios de fecha')}</th></tr></thead><tbody>
          {hitosOrdenados(doc.hitos).map(x => { const i = infoHito(doc, x, h); return (
            <tr key={x.id}><td>{fmtTxt(x.fecha) || '—'}</td><td className="txt">{x.nombre}{x.descripcion && <div className="sub">{x.descripcion}</div>}</td><td>{x.negocios.join(', ') || '—'}</td>
              <td className="num">{t('{a} de {b}', { a: i.hechas, b: i.total })}</td><td className="num">{i.pct}%</td><td className={({ Cumplido: 't-ok', 'En tiempo': 't-mut', 'En riesgo': 't-warn', Vencido: 't-dan' } as const)[i.estado]}>{t(i.estado)}</td><td>{i.detalle}</td><td>{previosDe(doc.hitos, x).map(p => p.nombre).join(', ') || '—'}</td><td>{textoRecorrido(x) || '—'}</td></tr>); })}
        </tbody></table></div></>}

      <h2>{t('Alertas')}</h2>
      {x.alertas.length ? <ul>{x.alertas.map((a, i) => <li key={i}>{a}</li>)}</ul> : <p className="vacio">{t('Sin alertas.')}</p>}

      {x.total > 0 && <>
        <TablaResumen titulo="Avance por responsable" lista={x.porResp} col="Responsable" />
        <TablaResumen titulo="Avance por negocio" lista={x.porNeg} col="Negocio" />
        <h2>{t('Tamaño y esfuerzo')}</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>{t('Horas máximas estimadas según el tamaño (XS 1 h, S 4 h, M 8 h, L 16 h, XL 40 h). No incluye las de Backlog ni las canceladas.')} {t('Total')}: <b>{x.horasTotal} h</b> · terminadas: <b>{x.horasHechas} h</b> · por hacer: <b>{x.horasTotal - x.horasHechas} h</b>.</p>
        <div className="scroll"><table><thead><tr><th>{t('Tamaño')}</th><th>{t('Significa')}</th><th className="num">{t('Actividades')}</th><th className="num">{t('Terminadas')}</th><th className="num">{t('Horas máx.')}</th></tr></thead><tbody>
          {x.porTam.filter(r => r.total).map(r => (
            <tr key={r.t}><td>{r.t ? <TamBadge t={r.t as keyof typeof TAMANOS} /> : <span className="t-mut">{t('Sin tamaño')}</span>}</td><td>{r.t ? t(TAMANOS[r.t as keyof typeof TAMANOS].txt) : t('No se estimó')}</td>
              <td className="num">{r.total}</td><td className="num">{r.comp}</td><td className="num">{r.t ? `${r.horas} h` : '—'}</td></tr>))}</tbody></table></div>
        <h3>{t('Esfuerzo por responsable')}</h3>
        <div className="scroll"><table><thead><tr><th>{t('Responsable')}</th>{ORDEN_TAMANOS.map(tz => <th key={tz} className="num">{tz}</th>)}<th className="num">{t('Sin tamaño')}</th><th className="num">{t('Horas máx.')}</th><th className="num">{t('Terminadas')}</th><th className="num">{t('Por hacer')}</th></tr></thead><tbody>
          {x.porResp.map(r => (
            <tr key={r.k}><td>{valorT(r.k)}</td>{ORDEN_TAMANOS.map(tz => <td key={tz} className={`num ${tz === 'XL' && r.tams[tz] ? 't-dan' : ''}`}>{r.tams[tz] || ''}</td>)}
              <td className="num t-mut">{r.tams[''] || ''}</td><td className="num">{r.horas} h</td><td className="num t-ok">{r.horasHechas} h</td><td className="num">{r.horasFalta} h</td></tr>))}</tbody></table></div>
      </>}

      <h2>{t('Actividades terminadas')} ({x.comp.length})</h2>
      {x.comp.length ? <div className="scroll"><table><thead><tr><th>{t('Negocio')}</th><th>{t('Actividad')}</th><th>{t('Tamaño')}</th><th>{t('Responsable')}</th><th>{t('Fin planeado')}</th><th>{t('Terminada')}</th><th>{t('Resultado')}</th><th>{t('Marcada por')}</th></tr></thead><tbody>
        {x.comp.map(a => { const r = resultado(a); return <tr key={a.id}><td>{negocioT(a)}</td><td className="txt">{a.actividad}</td><td><Ta a={a} /></td><td>{a.responsable || '—'}</td><td>{fmtTxt(a.fin) || '—'}</td><td>{fmtTxt(a.terminada) || '—'}</td><td className={r.cls}>{r.txt}</td><td>{quienTermino(doc, a.id) || '—'}</td></tr>; })}</tbody></table></div>
        : <p className="vacio">{t('Todavía no hay actividades terminadas.')}</p>}

      <h2>{t('Actividades sin terminar')} ({x.noTerm.length})</h2>
      {x.noTerm.length ? <div className="scroll"><table><thead><tr><th>{t('Negocio')}</th><th>{t('Actividad')}</th><th>{t('Tamaño')}</th><th>{t('Responsable')}</th><th>{t('Inicio')}</th><th>{t('Fin')}</th><th>{t('Estado')}</th><th>{t('Situación')}</th></tr></thead><tbody>
        {x.noTerm.map(a => { const s = situacion(a, h); return <tr key={a.id}><td>{negocioT(a)}</td><td className="txt">{a.actividad}</td><td><Ta a={a} /></td><td>{a.responsable || '—'}</td><td>{fmtTxt(a.inicio) || '—'}</td><td>{fmtTxt(a.fin) || '—'}</td><td>{chipEst(a)}</td><td className={s.cls}>{s.txt}</td></tr>; })}</tbody></table></div>
        : <p className="vacio">{t('No hay actividades pendientes.')}</p>}

      {x.canc.length > 0 && <>
        <h2>{t('Actividades canceladas')} ({x.canc.length})</h2>
        <div className="scroll"><table><thead><tr><th>{t('Negocio')}</th><th>{t('Actividad')}</th><th>{t('Tamaño')}</th><th>{t('Responsable')}</th><th>{t('Inicio')}</th><th>{t('Fin')}</th></tr></thead><tbody>
          {x.canc.map(a => <tr key={a.id}><td>{negocioT(a)}</td><td className="txt">{a.actividad}</td><td><Ta a={a} /></td><td>{a.responsable || '—'}</td><td>{fmtTxt(a.inicio) || '—'}</td><td>{fmtTxt(a.fin) || '—'}</td></tr>)}</tbody></table></div></>}

      <h2>{t('Quién hizo qué')}</h2>
      {x.porResp.length ? x.porResp.map(r => {
        const hechas = r.l.filter(a => a.est === 'Terminado'), faltan = r.l.filter(a => a.est !== 'Terminado' && a.est !== 'Cancelado'), canc = r.l.filter(a => a.est === 'Cancelado');
        const li = (a: ActR, extra: React.ReactNode) => <li key={a.id}>{a.tamano && <><TamBadge t={a.tamano} /> </>}{a.actividad.split('\n')[0]} <span className="sub">— {negocioT(a)}{extra}</span></li>;
        return (
          <div key={r.k} className="persona">
            <h3>{valorT(r.k)} <span className="sub" style={{ fontWeight: 400 }}>· {t('{c} de {m} terminadas ({p}%) · {hh} h de {h} h estimadas', { c: r.comp, m: r.med, p: r.pct, hh: r.horasHechas, h: r.horas })}{r.venc > 0 && <> · <span className="t-dan">{t('{n} {n|vencida|vencidas}', { n: r.venc })}</span></>}</span></h3>
            <div className="etq">{t('Terminó')}</div>
            {hechas.length ? <ul>{hechas.map(a => { const res = resultado(a); return li(a, <>{a.terminada ? ' · ' + fmtTxt(a.terminada) : ''} <span className={res.cls}>{res.txt}</span></>); })}</ul> : <p className="vacio" style={{ margin: '4px 0' }}>{t('Nada terminado todavía.')}</p>}
            {faltan.length > 0 && <><div className="etq">{t('Tiene pendiente')}</div><ul>{faltan.map(a => { const s = situacion(a, h); return li(a, <> · {chipEst(a)} <span className={s.cls}>{s.txt}</span></>); })}</ul></>}
            {canc.length > 0 && <><div className="etq">{t('Canceladas')}</div><ul>{canc.map(a => li(a, null))}</ul></>}
          </div>
        );
      }) : <p className="vacio">No hay actividades.</p>}

      {x.equipo.length > 0 && <>
        <h2>{t('Actividad del equipo (últimos 7 días)')}</h2>
        <p className="sub" style={{ margin: '0 0 8px' }}>{t('Según la bitácora: quién creó, cambió, terminó o eliminó actividades.')}</p>
        <div className="scroll"><table><thead><tr><th>{t('Persona')}</th><th className="num">{t('Movimientos')}</th><th className="num">{t('Creó')}</th><th className="num">{t('Cambió')}</th><th className="num">{t('Terminó')}</th><th className="num">{t('Eliminó')}</th><th>{t('Último movimiento')}</th></tr></thead><tbody>
          {x.equipo.map(r => <tr key={r.autor}><td>{r.autor}</td><td className="num">{r.total}</td><td className="num">{r.creo}</td><td className="num">{r.cambio}</td><td className="num t-ok">{r.termino}</td><td className="num">{r.elimino}</td><td>{fmtHora(r.ultimo)}</td></tr>)}</tbody></table></div></>}
      {rec.length > 0 && <>
        <h2>{t('Notas de los últimos 14 días')} ({rec.length})</h2>
        <div className="scroll"><table><thead><tr><th>{t('Fecha')}</th><th>{t('Autor')}</th><th>{t('Actividad')}</th><th>{t('Nota')}</th></tr></thead><tbody>
          {rec.map(n => { const a = x.acts.find(y => y.id === n.act)!; return <tr key={n.act + n.fecha + n.autor}><td style={{ whiteSpace: 'nowrap' }}>{fmtHora(n.fecha)}</td><td>{n.autor}</td><td>{a.actividad.split('\n')[0]}<div className="sub">{negocioT(a)}</div></td><td className="txt">{n.texto}</td></tr>; })}</tbody></table></div></>}
    </>
  );
}
