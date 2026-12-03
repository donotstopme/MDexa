import type { ReactNode } from 'react';
import type { Alerta } from '@mdexa/core';
import { t, useIdioma } from '../../estado/idioma';
import { claseColor, useProyectos } from '../../estado/proyectos';
import { Ico } from '../../original/iconos';
import { fmtCorta, fmtTxt } from '../../original/piezas';

const ICONO: Record<Alerta['tipo'], string> = { atrasado: 'alerta', sobrecarga: 'usuario', hito: 'bandera', sinResponsable: 'usuario', bloqueadas: 'candado' };

/** El texto de una alerta (con los colores de proyecto en el desglose) */
export function TextoAlerta({ a }: { a: Alerta }): ReactNode {
  const colores = useProyectos();
  const chip = (p: string, extra: ReactNode) => <span key={p} className={`pf-etq ${colores ? claseColor(colores, p) : ''}`}><i className="pf-pt" />{p} <b>{extra}</b></span>;
  switch (a.tipo) {
    case 'atrasado': return <>{t('{p} va atrasado: {r}', { p: a.proyecto ?? '', r: a.texto ?? '' })}{a.n > 0 && <span className="nd"> · {t('{n} {n|vencida|vencidas}', { n: a.n })}</span>}</>;
    case 'sobrecarga': return (
      <><b>{a.persona}</b> {t('supera {c} h en la semana del {f}: {h} h', { c: a.capacidad ?? 0, f: fmtCorta(a.semana ?? ''), h: a.total ?? 0 })}
        <span className="pf-alerta-desglose">{(a.desglose ?? []).map(d => chip(d.proyecto, t('{n} act. · {h} h', { n: d.n, h: d.h })))}</span>
        {a.n > 1 && <span className="nd"> · {t('{n} {n|semana|semanas}', { n: a.n })}</span>}</>);
    case 'hito': return <>{t('Hito «{h}» de {p}: {e}', { h: a.texto ?? '', p: a.proyecto ?? '', e: t(a.estadoHito ?? '') })}{a.fecha && <span className="nd"> · {fmtTxt(a.fecha)}</span>}</>;
    case 'sinResponsable': return <>{t('{p}: {n} {n|actividad vencida|actividades vencidas} sin responsable', { p: a.proyecto ?? '', n: a.n })}</>;
    case 'bloqueadas': return <>{t('{p}: {n} {n|actividad bloqueada|actividades bloqueadas} por dependencias', { p: a.proyecto ?? '', n: a.n })}</>;
  }
}

/** Dónde lleva cada alerta (lo muestra como pista del botón) */
export const destinoAlerta = (a: Alerta): string => (a.tipo === 'sobrecarga' ? t('Abre la vista Carga con esa persona') : a.tipo === 'hito' ? t('Abre los hitos') : t('Abre la Lista con ese proyecto'));

/** Franja plegable de alertas del Resumen: no se muestra si no hay nada que avisar; cada alerta es un botón que lleva a la vista con el filtro puesto */
export function PanelAlertas({ alertas, abierto, onAbierto, onIr }: { alertas: Alerta[]; abierto: boolean; onAbierto(v: boolean): void; onIr(a: Alerta): void }) {
  useIdioma();
  if (!alertas.length) return null;
  const altas = alertas.filter(a => a.gravedad === 'alta').length;
  return (
    <section className="pf-alertas" aria-label={t('Alertas del portafolio')}>
      <details open={abierto} onToggle={e => onAbierto((e.currentTarget as HTMLDetailsElement).open)}>
        <summary><Ico n="alerta" t={15} /> <b>{t('Alertas')}</b> <span className={`pf-alertas-n${altas ? ' alta' : ''}`}>{alertas.length}</span>
          <span className="nd">{altas ? t('{n} {n|requiere|requieren} atención ya', { n: altas }) : t('para revisar')}</span></summary>
        <ul className="pf-alertas-lista">
          {alertas.map(a => (
            <li key={a.id}>
              <button type="button" className={`pf-alerta ${a.gravedad}`} title={destinoAlerta(a)} onClick={() => onIr(a)}>
                <Ico n={ICONO[a.tipo]} t={14} /><span className="pf-alerta-txt"><TextoAlerta a={a} /></span><Ico n="sig" t={13} />
              </button>
            </li>))}
        </ul>
      </details>
    </section>
  );
}
