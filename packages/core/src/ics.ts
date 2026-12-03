import { tr, localeCore } from './i18n';
import { negocioT } from './reporte';
import { NOMBRE_APP } from './constantes';
import type { Actividad, Documento } from './tipos';
import { descRepite } from './recurrencia';
import { etqs } from './etiquetas';
import { hitosOrdenados, infoHito } from './hitos';
import type { Hito } from './tipos';
import { EST, addDias, cerrada, negocioDe, nomCorto, normaliza, subtareasDe, txtSubsDe } from './utilidades';

const fmtTxt = (d: string) => (d ? new Date(d + 'T00:00').toLocaleDateString(localeCore(), { day: '2-digit', month: 'short', year: 'numeric' }) : '');
export const icsEsc = (t: unknown): string => String(t ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Las líneas largas se doblan a 75 bytes (con acentos cuenta bytes, no letras) */
export function icsLinea(l: string): string {
  const enc = new TextEncoder(), out: string[] = []; let cur = '', bytes = 0;
  for (const ch of l) { const n = enc.encode(ch).length; if (bytes + n > 74) { out.push(cur); cur = ' '; bytes = 1; } cur += ch; bytes += n; }
  out.push(cur); return out.join('\r\n');
}

/** Archivo .ics: cada actividad con fecha fin es un evento de todo el día; con `alarma`, un recordatorio la tarde anterior */
export function generarICS(d: Documento, acts: Actividad[], alarma: boolean, archivo: string, ahora: Date = new Date(), hitos: Hito[] = [], proyecto?: string): string {
  const cat = (...v: string[]) => `CATEGORIES:${v.filter(Boolean).map(icsEsc).join(',')}`;
  const sello = ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const proy = d.meta.proyecto || archivo.replace(/\.md$/i, ''), uidBase = normaliza(proy).replace(/[^a-z0-9]+/g, '-') || 'mdexa';
  const ev = acts.map(a => {
    const dia = a.fin.replace(/-/g, ''), dia2 = addDias(a.fin, 1).replace(/-/g, '');
    const desc = [`${negocioT(a)} · ${tr(EST(a))}`, a.responsable && `${tr('Responsable')}: ${a.responsable}`, a.inicio && `${tr('Inicio')}: ${fmtTxt(a.inicio)}`, a.prioridad && `${tr('Prioridad')}: ${tr(a.prioridad)}`,
      a.tamano && `${tr('Tamaño')}: ${a.tamano}`, a.repite && tr('Se repite: {r}', { r: descRepite(a) }), etqs(a).length && `${tr('Etiquetas')}: ${etqs(a).join(', ')}`,
      subtareasDe(a).length && `${tr('Subtareas')} (${txtSubsDe(a)}):\n${subtareasDe(a).map(x => (x.ok ? '[x] ' : '[ ] ') + x.t).join('\n')}`,
      a.actividad.includes('\n') && `\n${a.actividad}`, `\n${proy} · ${NOMBRE_APP}`].filter(Boolean).join('\n');
    return ['BEGIN:VEVENT', `UID:${uidBase}-${a.id}@mdexa`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${dia}`, `DTEND;VALUE=DATE:${dia2}`,
      `SUMMARY:${icsEsc(`#${a.id} ${nomCorto(a)}${EST(a) === 'Terminado' ? ' ✓' : ''}`)}`, `DESCRIPTION:${icsEsc(desc)}`, cat(negocioT(a), proyecto ?? ''),
      'TRANSP:TRANSPARENT', ...(alarma && !cerrada(a) ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(tr('Vence: {n}', { n: nomCorto(a) }))}`, 'TRIGGER:-PT15H', 'END:VALARM'] : []), 'END:VEVENT'].map(icsLinea).join('\r\n');
  });
  const evH = hitos.filter(h => h.fecha).map(h => {
    const info = infoHito(d, h);
    const desc = [h.descripcion, h.negocios.length && `${tr('Negocios')}: ${h.negocios.join(', ')}`, tr('Avance: {p}% ({a} de {b} actividades)', { p: info.pct, a: info.hechas, b: info.total }), `\n${proy} · ${NOMBRE_APP}`].filter(Boolean).join('\n');
    return ['BEGIN:VEVENT', `UID:${uidBase}-hito-${h.id}@mdexa`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${h.fecha.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDias(h.fecha, 1).replace(/-/g, '')}`,
      `SUMMARY:${icsEsc(`◆ ${h.nombre}${info.estado === 'Cumplido' ? ' ✓' : ''}`)}`, `DESCRIPTION:${icsEsc(desc)}`, cat(tr('Hito'), proyecto ?? ''), 'TRANSP:TRANSPARENT',
      ...(alarma && info.estado !== 'Cumplido' ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(tr('Hito: {n}', { n: h.nombre }))}`, 'TRIGGER:-PT15H', 'END:VALARM'] : []), 'END:VEVENT'].map(icsLinea).join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MDexa//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', icsLinea(`X-WR-CALNAME:${icsEsc(proy)}`), ...evH, ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

/** Qué actividades se exportan: sólo las mías, las visibles o todas; con o sin las cerradas. `sinFin` cuenta las que no tienen fecha fin. */
export function actividadesIcs(d: Documento, que: 'mias' | 'filtradas' | 'todas', visibles: Actividad[], usuario: string, conCerradas: boolean): { lista: Actividad[]; sinFin: number } {
  const base = que === 'mias' ? d.actividades.filter(a => usuario && normaliza(a.responsable || '') === normaliza(usuario)) : que === 'filtradas' ? visibles : d.actividades;
  const conFin = base.filter(a => conCerradas || !cerrada(a));
  return { lista: conFin.filter(a => a.fin), sinFin: conFin.filter(a => !a.fin).length };
}

/** Hitos que acompañan a una exportación: todos, o los que incluyen alguna de las actividades de esa selección; los cumplidos sólo si se piden */
export function hitosIcs(d: Documento, que: 'mias' | 'filtradas' | 'todas', visibles: Actividad[], usuario: string, conCerradas: boolean): Hito[] {
  const base = que === 'mias' ? d.actividades.filter(a => usuario && normaliza(a.responsable || '') === normaliza(usuario)) : visibles;
  const ids = new Set(base.map(a => a.hito));
  return hitosOrdenados(d.hitos).filter(h => h.fecha && (que === 'todas' || ids.has(h.id)) && (conCerradas || infoHito(d, h).estado !== 'Cumplido'));
}
