import type { Actividad, Documento } from './tipos';
import { tr, localeCore } from './i18n';
import { negocioT, valorT } from './reporte';
import { analizarMeta, type AnalisisMeta } from './lista';
import { bloqueada, pendientesDe } from './dependencias';
import { hitosSemana, textoRecorrido } from './hitos';
import { seccionSemanalProyectos, type BloqueSemanal } from './portafolio-reporte';
import { EST, addDias, cerrada, dias, hoy as hoyDe, negocioDe, nomCorto, txtSubsDe } from './utilidades';

const fmtCorta = (d: string) => (d ? new Date(d + 'T00:00').toLocaleDateString(localeCore(), { day: '2-digit', month: 'short' }) : '');
const fmtTxt = (d: string) => (d ? new Date(d + 'T00:00').toLocaleDateString(localeCore(), { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const dd = (n: number) => tr('{n} {n|día|días}', { n });
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface DatosSemana {
  lunes: string; domingo: string; corte: string; pIni: string; pFin: string;
  terminadas: Actividad[]; atrasadas: Actividad[]; conRetraso: Actividad[]; enCurso: Actividad[]; viene: Actividad[]; bloq: Actividad[]; x: AnalisisMeta;
}

/** Qué pasó en una semana (`desp` 0 = esta, -1 = la pasada) y qué viene en la siguiente */
export function datosSemana(d: Documento, desp: number, h: string = hoyDe()): DatosSemana {
  const A = d.actividades, lunes = addDias(h, -((new Date(h + 'T00:00').getDay() + 6) % 7) + 7 * desp), domingo = addDias(lunes, 6);
  const corte = desp === 0 ? h : addDias(domingo, 1), pIni = addDias(lunes, 7), pFin = addDias(lunes, 13);
  const porNeg = (a: Actividad, b: Actividad) => negocioDe(a).localeCompare(negocioDe(b), 'es') || (a.fin || '9').localeCompare(b.fin || '9');
  const terminadas = A.filter(a => EST(a) === 'Terminado' && a.terminada >= lunes && a.terminada <= domingo).sort(porNeg);
  const atrasadas = A.filter(a => !cerrada(a) && a.fin && a.fin < corte).sort((a, b) => a.fin.localeCompare(b.fin));
  return {
    lunes, domingo, corte, pIni, pFin, terminadas, atrasadas, conRetraso: terminadas.filter(a => a.fin && a.terminada > a.fin),
    enCurso: A.filter(a => EST(a) === 'En progreso' && !atrasadas.includes(a)).sort(porNeg),
    viene: A.filter(a => !cerrada(a) && !atrasadas.includes(a) && ((a.fin && a.fin >= pIni && a.fin <= pFin) || (a.inicio && a.inicio >= pIni && a.inicio <= pFin))).sort(porNeg),
    bloq: A.filter(a => bloqueada(A, a)), x: analizarMeta(d, h),
  };
}

/** Texto del reporte semanal, en HTML con estilos en línea (para pegar en un correo) o en texto plano */
export function textoSemanal(doc: Documento, s: DatosSemana, html: boolean, o: { archivo: string; nombreApp: string; hoy?: string; /** Portafolio: el avance de cada proyecto por separado, después del resumen global */ proyectos?: BloqueSemanal[] }): { titulo: string; cuerpo: string } {
  const meta = doc.meta, h = o.hoy ?? hoyDe(), A = doc.actividades;
  const rango = (a: string, b: string) => tr('{a} al {b}', { a: fmtCorta(a), b: fmtCorta(b) });
  const quien = (a: Actividad) => [negocioT(a), a.responsable].filter(Boolean).join(' · ');
  const item = (a: Actividad, extra = '') => (html
    ? `<li><b>${esc(nomCorto(a))}</b> <span style="color:#667085">— ${esc(quien(a))}${extra ? ' · ' + esc(extra) : ''}</span></li>`
    : `  • ${nomCorto(a)} — ${quien(a)}${extra ? ' · ' + extra : ''}`);
  const sec = (tit: string, l: Actividad[], fn: (a: Actividad) => string, vacio: string) => (html
    ? `<h3 style="font-size:15px;margin:18px 0 6px">${tit} (${l.length})</h3>${l.length ? `<ul style="margin:0;padding-left:20px">${l.map(fn).join('')}</ul>` : `<p style="margin:0;color:#667085">${vacio}</p>`}`
    : `${tit.toLocaleUpperCase(localeCore())} (${l.length})\n${l.length ? l.map(fn).join('\n') : '  ' + vacio}\n`);
  const diasAtraso = (a: Actividad) => dias(a.fin, s.corte > h ? h : s.corte);
  const titulo = tr('Avance semanal · {p} · {r}', { p: meta.proyecto || o.archivo.replace(/\.md$/i, ''), r: rango(s.lunes, s.domingo) });
  const resumen = tr('Avance del proyecto: {p}% ({a} de {b} actividades terminadas)', { p: s.x.pctAv, a: s.x.terminadas, b: s.x.medibles }) + (meta.fin ? ' · ' + tr('meta al {f}', { f: fmtTxt(meta.fin) }) : '') + (s.x.ritmo ? ` · ${s.x.ritmo.txt}` : '') + '.';
  const hs = hitosSemana(doc, s.lunes, s.domingo, s.pFin, h);
  const detH = (x: (typeof hs)[number]) => `${fmtCorta(x.h.fecha) || tr('sin fecha')} · ${tr(x.info.estado)}${x.info.total ? ` · ${tr('{a} de {b} actividades', { a: x.info.hechas, b: x.info.total })}` : ''}${textoRecorrido(x.h) ? ` · ${textoRecorrido(x.h).toLocaleLowerCase(localeCore())}` : ''}`;
  const secHitos = !hs.length ? [] : [html
    ? `<h3 style="font-size:15px;margin:18px 0 6px">${tr('Hitos')} (${hs.length})</h3><ul style="margin:0;padding-left:20px">${hs.map(x => `<li><b>${esc(x.h.nombre)}</b> <span style="color:#667085">— ${esc(detH(x))}</span></li>`).join('')}</ul>`
    : `${tr('Hitos').toLocaleUpperCase(localeCore())} (${hs.length})\n${hs.map(x => `  • ${x.h.nombre} — ${detH(x)}`).join('\n')}\n`];
  const partes = [
    ...(o.proyectos?.length ? [seccionSemanalProyectos(o.proyectos, html, esc)] : []),
    ...secHitos,
    sec(tr('Terminadas esta semana'), s.terminadas, a => item(a, a.fin && a.terminada > a.fin ? tr('terminó {f}, {d} tarde', { f: fmtCorta(a.terminada), d: dd(dias(a.fin, a.terminada)) }) : tr('terminó {f}', { f: fmtCorta(a.terminada) })), tr('Ninguna.')),
    sec(tr('Atrasadas'), s.atrasadas, a => item(a, tr('vencía {f} · {d} de atraso · {e}', { f: fmtCorta(a.fin), d: dd(diasAtraso(a)), e: tr(EST(a)) })), tr('Ninguna. ¡Todo al día!')),
    ...(s.bloq.length ? [sec(tr('Bloqueadas por otra actividad'), s.bloq, a => item(a, tr('espera a {l}', { l: pendientesDe(A, a).map(x => '#' + x.id + ' ' + nomCorto(x)).join(', ') })), '')] : []),
    sec(tr('En progreso'), s.enCurso, a => item(a, a.fin ? tr('fin {f}', { f: fmtCorta(a.fin) }) + (txtSubsDe(a) ? ' · ' + tr('subtareas {s}', { s: txtSubsDe(a) }) : '') : tr('sin fecha fin')), tr('Ninguna.')),
    sec(tr('Qué viene ({r})', { r: rango(s.pIni, s.pFin) }), s.viene, a => item(a, a.inicio >= s.pIni && a.inicio <= s.pFin ? tr('inicia {f}', { f: fmtCorta(a.inicio) }) : tr('vence {f}', { f: fmtCorta(a.fin) })), tr('Nada programado.')),
  ];
  if (!html) return { titulo, cuerpo: `${titulo}\n\n${resumen}\n\n${partes.join('\n')}\n— ${tr('Generado con {app}', { app: o.nombreApp })}` };
  return { titulo, cuerpo: `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#1c2430;line-height:1.45">
    <h2 style="font-size:18px;margin:0 0 6px">${esc(titulo)}</h2><p style="margin:0 0 4px">${esc(resumen)}</p>${partes.join('')}
    <p style="margin:18px 0 0;color:#98a2b3;font-size:12px">${esc(tr('Generado con {app}', { app: o.nombreApp }))}</p></div>` };
}
