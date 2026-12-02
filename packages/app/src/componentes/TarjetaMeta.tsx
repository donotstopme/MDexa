import { claseHito, conSigno, recorridoHito, textoRecorrido, proximosHitos, cuandoEs, marcasMeta, plazoMeta, type AnalisisMeta, type DatosAvance, type Documento, type UnidadAvance } from '@mdexa/core';
import { COLOR_HITO } from './DialogoHitos';
import { BloqueAvance } from './GraficaAvance';
import { Ico } from '../original/iconos';
import { fmtTxt } from '../original/piezas';
import { t, useIdioma } from '../estado/idioma';

export function TarjetaMeta({ doc, a, editando, onEditar, verAvance, onVerAvance, unidad, onUnidad, avance, hoy, onHito, onHitos, onNuevoHito, compacta, onCompacta }: {
  doc: Documento; a: AnalisisMeta; editando: boolean; onEditar(): void; verAvance: boolean; onVerAvance(v: boolean): void; unidad: UnidadAvance; onUnidad(u: UnidadAvance): void; avance: DatosAvance | null;
  compacta?: boolean; onCompacta?(v: boolean): void;
  hoy?: string; onHito?(id: number): void; onHitos?(): void; onNuevoHito?(): void;
}) {
  useIdioma();
  const m = doc.meta, tm = a.tiempo;
  const btn = <>{editando && <button onClick={onEditar}><Ico n="calendario" /> {m.inicio ? t('Editar meta') : t('Definir meta')}</button>}
    <button type="button" className="meta-plegar" aria-expanded title={t('Reducir este bloque; se conservan el avance y los próximos hitos')} onClick={() => onCompacta?.(true)}><Ico n="contraer" /> {t('Compactar')}</button></>;
  const prox = proximosHitos(doc, hoy), MAX = 4;
  if (compacta) return <MetaCompacta doc={doc} a={a} hoy={hoy} onHito={onHito} onHitos={onHitos} onExpandir={() => onCompacta?.(false)} />;
  // Con el archivo tomado la sección aparece aunque no haya hitos: desde aquí se crea el primero
  const hitos = (!!doc.hitos.length || editando) && (
    <div className="m-hitos">
      <div className="m-hitos-cab"><span className="etq"><Ico n="bandera" t={13} /> {t('Próximos hitos')}</span>
        <div className="barra">
          {!!doc.hitos.length && <button type="button" onClick={onHitos}>{t('Ver todos ({n})', { n: doc.hitos.length })}</button>}
          {editando && <button type="button" title={t('Crear un hito y elegir sus actividades')} onClick={onNuevoHito}><Ico n="bandera" /> {t('Nuevo hito')}</button>}</div></div>
      {!prox.length && <div className="nd">{doc.hitos.length ? t('Todos los hitos están cumplidos.') : t('Todavía no hay hitos.')}</div>}
      {prox.slice(0, MAX).map(({ h, info }) => (
        <button type="button" key={h.id} className="m-hito" data-hito={h.id} onClick={() => onHito?.(h.id)} title={`${h.negocios.join(', ')}${h.descripcion ? '\n' + h.descripcion : ''}${info.espera.length ? '\n' + t('Espera a: {n}', { n: info.espera.map(x => x.nombre).join(', ') }) : ''}`}>
          <span className="m-hito-nom"><i className={`hito-punto ${claseHito(h, info.estado)}`} />{h.nombre}</span><span className="nd">{fmtTxt(h.fecha)}{recorridoHito(h) && <span className="hito-recorrido" title={textoRecorrido(h)}> ↻{recorridoHito(h)!.veces} · {conSigno(recorridoHito(h)!.dias)}</span>}</span>
          <span className="bar"><span className="f-verde" style={{ width: `${info.pct}%` }} /></span><span className="nd">{info.hechas}/{info.total}</span>
          <b className={COLOR_HITO[info.estado]} title={info.detalle}>{t(info.estado)}</b></button>))}
      {prox.length > MAX && <div className="nd">{t('y {n} más', { n: prox.length - MAX })}</div>}
    </div>
  );
  if (!tm) return (
    <div className="card" id="metaCard"><div className="meta-top"><div><div className="etq"><Ico n="bandera" t={13} /> {t('Meta del proyecto')}</div><div className="rango nd">{t('Sin meta definida')}</div></div><div className="barra">{btn}</div></div>{hitos}</div>
  );
  return (
    <div className="card" id="metaCard">
      <div className="meta-top">
        <div><div className="etq"><Ico n="bandera" t={13} /> {t('Meta del proyecto')}</div>
          <div className="rango">{fmtTxt(m.inicio)} → {fmtTxt(m.fin)} <span className="nd" style={{ fontWeight: 400, fontSize: 14 }}>· {t('{n} {n|día|días}', { n: tm.totalD })}</span></div></div>
        <div className="barra">{btn}</div>
      </div>
      <div className="progresos">
        <div><div className="fila-p"><span>{t('Tiempo transcurrido')}</span><span>{!tm.iniciada ? t('aún no inicia') : tm.terminada ? t('terminó') : t('día {d} de {n}', { d: tm.trans, n: tm.totalD })} · {tm.pct}%</span></div>
          <div className="bar"><div className="f-azul" style={{ width: `${tm.pct}%` }} /></div></div>
        <div><div className="fila-p"><span title={t('No cuentan las actividades en Backlog ni las canceladas')}>{t('Actividades terminadas')}</span>
          <span>{t('{h} de {n}', { h: a.terminadas, n: a.medibles })}{a.sinContar ? ' ' + t('(sin contar {n} en backlog o canceladas)', { n: a.sinContar }) : ''} · {a.pctAv}%</span></div>
          <div className="bar"><div className="f-verde" style={{ width: `${a.pctAv}%` }} /></div></div>
      </div>
      <div className="meta-pie">{a.ritmo ? <div className={`ritmo ${a.ritmo.cls}`} title={a.ritmo.det}>{a.ritmo.txt}</div> : <span />}
        <button className="av-toggle" aria-expanded={verAvance} onClick={() => onVerAvance(!verAvance)}><Ico n="grafica" t={14} /> {verAvance ? t('Ocultar gráfica de avance') : t('Ver gráfica de avance')}</button></div>
      {hitos}
      {verAvance && <BloqueAvance d={avance} unidad={unidad} onUnidad={onUnidad} />}
    </div>
  );
}

/** Tres líneas: encabezado, tiempo (con los hitos en su fecha) contra actividades terminadas, y los dos hitos que siguen */
function MetaCompacta({ doc, a, hoy, onHito, onHitos, onExpandir }: { doc: Documento; a: AnalisisMeta; hoy?: string; onHito?(id: number): void; onHitos?(): void; onExpandir(): void }) {
  useIdioma();
  const m = doc.meta, tm = a.tiempo, prox = proximosHitos(doc, hoy), marcas = marcasMeta(doc, hoy);
  return (
    <div className="card compacta" id="metaCard">
      <div className="mc-cab">
        <span className="etq"><Ico n="bandera" t={13} /> {t('Meta')}</span>
        {tm ? <><span className="rango">{fmtTxt(m.inicio)} → {fmtTxt(m.fin)}</span><span className="nd">· {plazoMeta(m.inicio, m.fin, hoy)}</span></> : <span className="nd">{t('Sin meta definida')}</span>}
        <span className="mc-der">{a.ritmo && <span className={`ritmo ${a.ritmo.cls}`} title={a.ritmo.det}>{a.ritmo.txt}</span>}
          <button type="button" className="meta-plegar" aria-expanded={false} title={t('Ver el bloque completo')} onClick={onExpandir}><Ico n="expandir" /> {t('Expandir')}</button></span>
      </div>
      {tm && (
        <div className="mc-barras">
          <span>{t('Tiempo')}</span>
          <div className="mc-tiempo">
            <div className="bar"><div className="f-azul" style={{ width: `${tm.pct}%` }} /></div>
            {tm.iniciada && !tm.terminada && <i className="mc-hoy" style={{ left: `${tm.pct}%` }} title={t('Hoy')} />}
            {marcas.map(k => {
              const uno = k.hitos.length === 1 ? k.hitos[0]! : null;
              const texto = k.hitos.map(({ h, info }) => `${h.nombre} · ${fmtTxt(h.fecha)} · ${t(info.estado)} (${info.hechas}/${info.total})`).join('\n') + (k.fuera ? '\n' + t('({d} del periodo de la meta)', { d: t(k.fuera) }) : '');
              return <button type="button" key={k.hitos[0]!.h.id} className={`mc-marca ${uno ? claseHito(uno.h, k.estado) : claseHito({}, k.estado) + ' varios'} ${k.fuera ? 'fuera' : ''}`} style={{ left: `${k.x}%` }} title={texto} aria-label={texto}
                onClick={() => (uno ? onHito?.(uno.h.id) : onHitos?.())}><i>{uno ? '' : <b>{k.hitos.length}</b>}</i></button>;
            })}
          </div>
          <span className="mc-val" title={!tm.iniciada ? t('Aún no inicia') : tm.terminada ? t('Terminó') : t('Día {d} de {n}', { d: tm.trans, n: tm.totalD })}><b>{tm.pct}%</b> <span className="nd">{!tm.iniciada ? t('aún no inicia') : tm.terminada ? t('terminó') : t('día {d} de {n}', { d: tm.trans, n: tm.totalD })}</span></span>
          <span title={t('No cuentan las actividades en Backlog ni las canceladas')}>{t('Terminadas')}</span>
          <div className="bar"><div className="f-verde" style={{ width: `${a.pctAv}%` }} /></div>
          <span className="mc-val"><b>{a.pctAv}%</b> <span className="nd">{t('{h} de {n}', { h: a.terminadas, n: a.medibles })}</span></span>
        </div>)}
      {!!doc.hitos.length && (
        <div className="mc-sig">
          <span className="etq">{t('Siguen')}</span>
          {!prox.length && <span className="nd">{t('Todos los hitos están cumplidos.')}</span>}
          {prox.slice(0, 2).map(({ h, info }) => (
            <button type="button" key={h.id} className="mc-prox" data-hito={h.id} title={info.detalle} onClick={() => onHito?.(h.id)}>
              <i className={`hito-punto ${claseHito(h, info.estado)}`} /><span className="mc-nom">{h.nombre}</span>
              <span className="nd">{fmtTxt(h.fecha)}{h.fecha && ` (${cuandoEs(h.fecha, hoy)})`} · {info.hechas}/{info.total}</span><b className={COLOR_HITO[info.estado]}>{t(info.estado)}</b></button>))}
          <button type="button" className="mc-mas" title={t('Ver todos los hitos ({n})', { n: doc.hitos.length })} onClick={onHitos}>{prox.length > 2 ? `+${prox.length - 2}` : t('Ver todos')}</button>
        </div>)}
    </div>
  );
}
