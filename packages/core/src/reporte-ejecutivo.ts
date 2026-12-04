import type { Actividad, Documento } from './tipos';
import { fusionar, resumenProyecto } from './portafolio';
import { coloresDeFusion } from './portafolio-reporte';
import { alertasResumen, CAPACIDAD_CARGA, SEMANAS_CONFLICTO, type Alerta } from './portafolio-alertas';
import { infoHito } from './hitos';
import { calcularCarga } from './vistas';
import { partesNegocio, PALETA_PROYECTOS, N_COLORES_PROYECTO } from './proyectos';
import { dias, hoy as hoyDe } from './utilidades';
import { localeCore, tr } from './i18n';

/**
 * REPORTE EJECUTIVO de una página para dirección (Portafolio). Lógica pura y determinista (la fecha `hoy` se inyecta, sin DOM).
 *
 * SEMÁFORO de cada proyecto (se deriva del ritmo que ya muestra la tarjeta del Resumen: avance contra tiempo transcurrido):
 *  - ROJO:  el ritmo está en rojo (avance bastante por debajo del tiempo transcurrido, o la meta venció sin terminar)
 *           o tiene algún hito VENCIDO (fecha pasada sin cumplir).
 *  - ÁMBAR: el ritmo está en ámbar, o tiene actividades vencidas, o actividades bloqueadas por dependencias, o algún hito EN RIESGO.
 *  - VERDE: nada de lo anterior (al día, aún no inicia o meta cumplida, sin vencidas ni bloqueadas).
 * El semáforo GLOBAL es el peor de los proyectos incluidos. Cada semáforo lleva texto y símbolo además del color.
 *
 * UNA PÁGINA: la hoja nunca crece sin avisar. Muestra hasta `MAX_PROYECTOS` (8) proyectos —los más graves primero— y el resto se
 * resume en una línea («y N más: 2 en rojo…»); hitos, riesgos y personas también tienen tope, con «y N más».
 *
 * ARCHIVADOS: por omisión no se incluyen (el que llama decide qué proyectos entrega); con `incluirArchivados` entran marcados.
 */
export const MAX_PROYECTOS = 8, MAX_HITOS = 6, MAX_RIESGOS = 6, MAX_PERSONAS = 5, DIAS_HITOS = 30;

export type Semaforo = 'verde' | 'ambar' | 'rojo';
export const ORDEN_SEMAFORO: Record<Semaforo, number> = { rojo: 0, ambar: 1, verde: 2 };
export const SIMBOLO_SEMAFORO: Record<Semaforo, string> = { rojo: '▲', ambar: '◆', verde: '●' };
export const textoSemaforo = (s: Semaforo): string => (s === 'rojo' ? tr('Rojo') : s === 'ambar' ? tr('Ámbar') : tr('Verde'));

export interface EntradaEjecutivo {
  ref: string; nombre: string; doc: Documento;
  /** Estaba archivado en este equipo (sólo llega aquí si la persona pidió incluirlos) */
  archivado?: boolean;
}
export interface OpcionesEjecutivo {
  /** Título del portafolio */
  titulo: string; hoy?: string; ahora?: number;
  /** Colores elegidos (ref → índice de la paleta) */
  colores?: Readonly<Record<string, number>>;
  capacidad?: number;
  /** Nombres de los proyectos archivados que NO se incluyeron (sólo para el pie) */
  excluidos?: string[];
}

export interface FilaEjecutivo {
  ref: string; nombre: string; color: number; archivado: boolean;
  semaforo: Semaforo; motivos: string[];
  pct: number; terminadas: number; medibles: number; tiempoPct: number | null;
  vencidas: number; bloqueadas: number; hitosVencidos: number; hitosRiesgo: number;
}
export interface HitoEjecutivo { proyecto: string; color: number; nombre: string; fecha: string; estado: 'Vencido' | 'En riesgo' | 'En tiempo'; dias: number }
export interface PersonaEjecutiva { persona: string; horas: number; pico: number; semana: string; capacidad: number; saturada: boolean; proyectos: string[] }
export interface ReporteEjecutivo {
  titulo: string; hoy: string;
  global: { semaforo: Semaforo; pct: number; terminadas: number; medibles: number; proyectos: number; actividades: number; vencidas: number; bloqueadas: number };
  /** Todos los proyectos incluidos, los más graves primero */
  filas: FilaEjecutivo[];
  /** Los que caben en la hoja y cuántos quedaron resumidos en «y N más» */
  visibles: FilaEjecutivo[]; omitidas: number; resumenOmitidas: Record<Semaforo, number>;
  hitos: HitoEjecutivo[]; hitosOmitidos: number;
  riesgos: Alerta[]; riesgosOmitidos: number;
  personas: PersonaEjecutiva[]; personasOmitidas: number;
  incluidos: string[]; archivadosIncluidos: string[]; excluidos: string[];
}

/** Semáforo de un proyecto y por qué (ver la regla arriba) */
export function semaforoProyecto(doc: Documento, hoy: string, ahora = 0): { semaforo: Semaforo; motivos: string[]; hitosVencidos: number; hitosRiesgo: number } {
  const r = resumenProyecto(doc, hoy, ahora), motivos: string[] = [];
  let hv = 0, hr = 0;
  for (const h of doc.hitos) { const e = infoHito(doc, h, hoy).estado; if (e === 'Vencido') hv++; else if (e === 'En riesgo') hr++; }
  const ritmo = r.ritmo?.cls;
  if (ritmo === 'es-rojo') motivos.push(r.ritmo!.txt);
  if (hv) motivos.push(tr('{n} {n|hito vencido|hitos vencidos}', { n: hv }));
  if (ritmo === 'es-amar') motivos.push(r.ritmo!.txt);
  if (r.conteos.vencidas) motivos.push(tr('{n} {n|vencida|vencidas}', { n: r.conteos.vencidas }));
  if (r.conteos.bloqueadas) motivos.push(tr('{n} {n|bloqueada|bloqueadas}', { n: r.conteos.bloqueadas }));
  if (hr) motivos.push(tr('{n} {n|hito en riesgo|hitos en riesgo}', { n: hr }));
  const semaforo: Semaforo = ritmo === 'es-rojo' || hv ? 'rojo' : ritmo === 'es-amar' || r.conteos.vencidas || r.conteos.bloqueadas || hr ? 'ambar' : 'verde';
  return { semaforo, motivos, hitosVencidos: hv, hitosRiesgo: hr };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function reporteEjecutivo(entradas: readonly EntradaEjecutivo[], o: OpcionesEjecutivo): ReporteEjecutivo {
  const hoy = o.hoy ?? hoyDe(), ahora = o.ahora ?? 0, cap = o.capacidad && o.capacidad > 0 ? o.capacidad : CAPACIDAD_CARGA;
  const fusion = fusionar(entradas.map(e => ({ clave: e.ref, nombre: e.nombre, doc: e.doc })));
  const colores = coloresDeFusion(fusion, o.colores);
  const nombreDe = (ref: string) => fusion.nombres.get(ref) ?? ref;
  const filas: FilaEjecutivo[] = entradas.map(e => {
    const r = resumenProyecto(e.doc, hoy, ahora), s = semaforoProyecto(e.doc, hoy, ahora), nombre = nombreDe(e.ref);
    return {
      ref: e.ref, nombre, color: colores.get(nombre) ?? 0, archivado: !!e.archivado, semaforo: s.semaforo, motivos: s.motivos,
      pct: r.avance.pct, terminadas: r.avance.terminadas, medibles: r.avance.medibles, tiempoPct: r.tiempoPct,
      vencidas: r.conteos.vencidas, bloqueadas: r.conteos.bloqueadas, hitosVencidos: s.hitosVencidos, hitosRiesgo: s.hitosRiesgo,
    };
  }).sort((a, b) => ORDEN_SEMAFORO[a.semaforo] - ORDEN_SEMAFORO[b.semaforo] || b.vencidas - a.vencidas || a.nombre.localeCompare(b.nombre, 'es'));
  const visibles = filas.slice(0, MAX_PROYECTOS), resto = filas.slice(MAX_PROYECTOS);
  const resumenOmitidas: Record<Semaforo, number> = { rojo: 0, ambar: 0, verde: 0 };
  for (const f of resto) resumenOmitidas[f.semaforo]++;
  const medibles = filas.reduce((s, f) => s + f.medibles, 0), terminadas = filas.reduce((s, f) => s + f.terminadas, 0);
  const global = {
    semaforo: (filas.reduce<Semaforo | null>((m, f) => (m === null || ORDEN_SEMAFORO[f.semaforo] < ORDEN_SEMAFORO[m] ? f.semaforo : m), null) ?? 'verde') as Semaforo,
    pct: medibles ? Math.round(terminadas * 100 / medibles) : 0, terminadas, medibles, proyectos: filas.length,
    actividades: entradas.reduce((s, e) => s + e.doc.actividades.length, 0), vencidas: filas.reduce((s, f) => s + f.vencidas, 0), bloqueadas: filas.reduce((s, f) => s + f.bloqueadas, 0),
  };
  // hitos: vencidos (sin cumplir) y los que caen en los próximos DIAS_HITOS días
  const hitos: HitoEjecutivo[] = [];
  for (const e of entradas) for (const h of e.doc.hitos) {
    const i = infoHito(e.doc, h, hoy); if (i.estado === 'Cumplido' || !h.fecha) continue;
    const d = dias(hoy, h.fecha);
    if (i.estado === 'Vencido' || (d >= 0 && d <= DIAS_HITOS)) hitos.push({ proyecto: nombreDe(e.ref), color: colores.get(nombreDe(e.ref)) ?? 0, nombre: h.nombre, fecha: h.fecha, estado: i.estado === 'Vencido' ? 'Vencido' : i.estado === 'En riesgo' ? 'En riesgo' : 'En tiempo', dias: d });
  }
  hitos.sort((a, b) => Number(b.estado === 'Vencido') - Number(a.estado === 'Vencido') || a.fecha.localeCompare(b.fecha) || a.proyecto.localeCompare(b.proyecto, 'es'));
  // riesgos: las mismas alertas del panel del Resumen, salvo las que ya dice el semáforo (atrasado) o la tabla de hitos
  const todas = alertasResumen({ proyectos: entradas.map(e => ({ ref: e.ref, nombre: nombreDe(e.ref), doc: e.doc })), actividades: fusion.doc.actividades, hoy, ahora, capacidad: cap, semanas: SEMANAS_CONFLICTO })
    .filter(a => a.tipo === 'sobrecarga' || a.tipo === 'sinResponsable' || a.tipo === 'bloqueadas');
  // personas con mayor carga (las próximas semanas, mismo cálculo de Carga)
  const carga = calcularCarga(fusion.doc.actividades, hoy, SEMANAS_CONFLICTO), personas: PersonaEjecutiva[] = [];
  for (const f of carga.filas) {
    if (!f.p) continue;
    const horas = f.celdas.reduce((s, c) => s + c.h, 0); if (horas <= 0) continue;
    let k = 0; f.celdas.forEach((c, i) => { if (c.h > f.celdas[k]!.h) k = i; });
    const acts: Actividad[] = f.celdas.flatMap(c => c.acts);
    personas.push({ persona: f.p, horas: r1(horas), pico: r1(f.celdas[k]!.h), semana: carga.semanas[k]!, capacidad: cap, saturada: f.celdas[k]!.h > cap, proyectos: [...new Set(acts.map(a => partesNegocio(a.negocio).proyecto))].sort((a, b) => a.localeCompare(b, 'es')) });
  }
  personas.sort((a, b) => b.pico - a.pico || b.horas - a.horas || a.persona.localeCompare(b.persona, 'es'));
  return {
    titulo: o.titulo, hoy, global, filas, visibles, omitidas: resto.length, resumenOmitidas,
    hitos: hitos.slice(0, MAX_HITOS), hitosOmitidos: Math.max(0, hitos.length - MAX_HITOS),
    riesgos: todas.slice(0, MAX_RIESGOS), riesgosOmitidos: Math.max(0, todas.length - MAX_RIESGOS),
    personas: personas.slice(0, MAX_PERSONAS), personasOmitidas: Math.max(0, personas.length - MAX_PERSONAS),
    incluidos: filas.filter(f => !f.archivado).map(f => f.nombre), archivadosIncluidos: filas.filter(f => f.archivado).map(f => f.nombre), excluidos: [...(o.excluidos ?? [])],
  };
}

/* ---------------- texto: Markdown y HTML ---------------- */

const fecha = (d: string) => (d ? new Date(d + 'T00:00').toLocaleDateString(localeCore(), { day: '2-digit', month: 'short' }) : '');
const fechaLarga = (d: string) => new Date(d + 'T00:00').toLocaleDateString(localeCore(), { day: 'numeric', month: 'long', year: 'numeric' });
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const celda = (s: unknown) => String(s ?? '').replace(/\|/g, '/').replace(/\r?\n/g, ' ');

/** Une hasta 3 elementos y resume el resto («+4 más»): las listas largas nunca desbordan la hoja */
const unir = (items: string[], sep = ' + ', max = 3) => items.slice(0, max).join(sep) + (items.length > max ? `${sep}${tr('+{n} más', { n: items.length - max })}` : '');

/** Texto plano de una alerta de riesgo */
export function textoRiesgo(a: Alerta): string {
  switch (a.tipo) {
    case 'sobrecarga': return `${a.persona}: ${tr('supera {c} h en la semana del {f}: {h} h', { c: a.capacidad ?? 0, f: fecha(a.semana ?? ''), h: a.total ?? 0 })} (${unir((a.desglose ?? []).map(d => `${d.proyecto} ${d.h} h`))})`;
    case 'sinResponsable': return tr('{p}: {n} {n|actividad vencida|actividades vencidas} sin responsable', { p: a.proyecto ?? '', n: a.n });
    case 'bloqueadas': return tr('{p}: {n} {n|actividad bloqueada|actividades bloqueadas} por dependencias', { p: a.proyecto ?? '', n: a.n });
    case 'hito': return tr('Hito «{h}» de {p}: {e}', { h: a.texto ?? '', p: a.proyecto ?? '', e: tr(a.estadoHito ?? '') });
    case 'atrasado': return tr('{p} va atrasado: {r}', { p: a.proyecto ?? '', r: a.texto ?? '' });
  }
}
const textoHito = (h: HitoEjecutivo) => `${h.estado === 'Vencido' ? tr('Vencido hace {d}', { d: tr('{n} {n|día|días}', { n: -h.dias }) }) : h.dias === 0 ? tr('Es hoy') : tr('En {d}', { d: tr('{n} {n|día|días}', { n: h.dias }) })}`;
const masOmitidas = (r: ReporteEjecutivo) => tr('y {n} más: {a} en rojo, {b} en ámbar, {c} en verde', { n: r.omitidas, a: r.resumenOmitidas.rojo, b: r.resumenOmitidas.ambar, c: r.resumenOmitidas.verde });
const pie = (r: ReporteEjecutivo) => {
  const t = [tr('Proyectos incluidos ({n}): {l}', { n: r.incluidos.length + r.archivadosIncluidos.length, l: [...r.incluidos, ...r.archivadosIncluidos.map(x => `${x} (${tr('archivado')})`)].join(', ') || '—' })];
  if (r.excluidos.length) t.push(tr('No incluidos por estar archivados ({n}): {l}', { n: r.excluidos.length, l: r.excluidos.join(', ') }));
  return t;
};

export function ejecutivoMd(r: ReporteEjecutivo, o: { nombreApp: string; version: string }): string {
  const g = r.global;
  let m = `# ${tr('Reporte ejecutivo')} · ${celda(r.titulo)}\n\n${fechaLarga(r.hoy)} · ${SIMBOLO_SEMAFORO[g.semaforo]} ${tr('Semáforo global')}: **${textoSemaforo(g.semaforo)}**\n\n`;
  m += `**${tr('Avance global')}:** ${g.pct}% (${tr('{h} de {n}', { h: g.terminadas, n: g.medibles })}) · ${tr('{n} {n|proyecto|proyectos}', { n: g.proyectos })} · ${tr('{n} {n|vencida|vencidas}', { n: g.vencidas })} · ${tr('{n} {n|bloqueada|bloqueadas}', { n: g.bloqueadas })}\n\n`;
  m += `## ${tr('Proyectos')}\n\n| ${tr('Semáforo')} | ${tr('Proyecto')} | ${tr('Avance')} | ${tr('Tiempo')} | ${tr('Vencidas')} | ${tr('Bloqueadas')} | ${tr('Motivo')} |\n|---|---|---:|---:|---:|---:|---|\n`;
  for (const f of r.visibles) m += `| ${SIMBOLO_SEMAFORO[f.semaforo]} ${textoSemaforo(f.semaforo)} | ${celda(f.nombre)}${f.archivado ? ` (${tr('archivado')})` : ''} | ${f.pct}% | ${f.tiempoPct === null ? '—' : f.tiempoPct + '%'} | ${f.vencidas} | ${f.bloqueadas} | ${celda(f.motivos.join(', ') || tr('Sin novedad'))} |\n`;
  if (r.omitidas) m += `\n_${masOmitidas(r)}_\n`;
  m += `\n## ${tr('Hitos: vencidos y próximos {n} días', { n: DIAS_HITOS })}\n\n`;
  m += r.hitos.length ? r.hitos.map(h => `- ${h.estado === 'Vencido' ? '▲' : '◆'} **${celda(h.nombre)}** (${celda(h.proyecto)}) · ${fecha(h.fecha)} · ${textoHito(h)}`).join('\n') + '\n' : `${tr('Ninguno.')}\n`;
  if (r.hitosOmitidos) m += `\n_${tr('y {n} más', { n: r.hitosOmitidos })}_\n`;
  m += `\n## ${tr('Riesgos')}\n\n`;
  m += r.riesgos.length ? r.riesgos.map(a => `- ${a.gravedad === 'alta' ? '▲' : '◆'} ${celda(textoRiesgo(a))}`).join('\n') + '\n' : `${tr('Sin riesgos que reportar.')}\n`;
  if (r.riesgosOmitidos) m += `\n_${tr('y {n} más', { n: r.riesgosOmitidos })}_\n`;
  m += `\n## ${tr('Personas con mayor carga')}\n\n`;
  m += r.personas.length ? r.personas.map(p => `- ${p.saturada ? '▲' : '●'} **${celda(p.persona)}**: ${tr('pico {h} h de {c} h (semana del {f})', { h: p.pico, c: p.capacidad, f: fecha(p.semana) })} · ${tr('{h} h en 4 semanas', { h: p.horas })} · ${celda(unir(p.proyectos))}`).join('\n') + '\n' : `${tr('Nadie con carga pendiente.')}\n`;
  if (r.personasOmitidas) m += `\n_${tr('y {n} más', { n: r.personasOmitidas })}_\n`;
  m += `\n---\n${pie(r).join('  \n')}  \n${tr('Semáforo: rojo = ritmo atrasado o hito vencido; ámbar = ritmo en riesgo, vencidas, bloqueadas o hito en riesgo; verde = sin nada de eso.')}  \n_${o.nombreApp} v${o.version}_\n`;
  return m;
}

/** HTML completo e independiente, pensado para UNA hoja carta o A4. Los colores de proyecto salen de la paleta (claro); el semáforo lleva texto y símbolo. */
export function ejecutivoHtml(r: ReporteEjecutivo, o: { nombreApp: string; version: string; idioma: string }): string {
  const g = r.global, pt = (c: number) => PALETA_PROYECTOS[c % N_COLORES_PROYECTO]!.claro;
  const sem = (s: Semaforo) => `<span class="sem ${s}"><i aria-hidden="true">${SIMBOLO_SEMAFORO[s]}</i> ${esc(textoSemaforo(s))}</span>`;
  const barra = (p: number, cls = '') => `<span class="bar ${cls}" role="img" aria-label="${p}%"><b style="width:${Math.max(0, Math.min(100, p))}%"></b></span>`;
  const chip = (nombre: string, c: number) => `<span class="pn" style="color:${pt(c).fg};background:${pt(c).bg};border-color:${pt(c).pt}">${esc(nombre)}</span>`;
  const filas = r.visibles.map(f => `<tr><td>${sem(f.semaforo)}</td><td>${chip(f.nombre, f.color)}${f.archivado ? ` <em>(${esc(tr('archivado'))})</em>` : ''}</td><td class="n">${barra(f.pct)} ${f.pct}%</td><td class="n">${f.tiempoPct === null ? '—' : f.tiempoPct + '%'}</td><td class="n">${f.vencidas}</td><td class="n">${f.bloqueadas}</td><td class="mot">${esc(f.motivos.join(' · ') || tr('Sin novedad'))}</td></tr>`).join('');
  const lista = (items: string[], vacio: string, mas: number) => `${items.length ? `<ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p class="vacio">${esc(vacio)}</p>`}${mas ? `<p class="mas">${esc(tr('y {n} más', { n: mas }))}</p>` : ''}`;
  const css = `*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;background:#fff;color:#1c2430;font:11px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
@page{size:auto;margin:9mm}.hoja{max-width:190mm;margin:0 auto;padding:10px 4px}h1{font-size:19px;margin:0}h2{font-size:12px;margin:9px 0 3px;border-bottom:1px solid #98a2b3;padding-bottom:2px;text-transform:uppercase;letter-spacing:.04em}
.sub{color:#475467;margin:2px 0 6px}.cab{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.glob{display:flex;align-items:center;gap:10px;margin:4px 0}.glob .pct{font-size:20px;font-weight:700}
.bar{display:inline-block;vertical-align:middle;width:70px;height:7px;border:1px solid #667085;border-radius:4px;background:#fff;overflow:hidden}.bar.gr{width:260px;height:10px}.bar b{display:block;height:100%;background:#0b6e44}
table{width:100%;border-collapse:collapse}th,td{padding:2px 5px;border-bottom:1px solid #d0d5dd;text-align:left;vertical-align:middle}th{font-size:10px;color:#344054}td.n,th.n{text-align:right;white-space:nowrap}td.mot{color:#475467}
.sem{display:inline-block;min-width:62px;padding:0 6px;border-radius:9px;font-weight:700;font-size:10px;border:1.5px solid}.sem i{font-style:normal}.sem.rojo{color:#8f1d12;background:#fde7e4;border-color:#b42318}.sem.ambar{color:#7a4a00;background:#fff3d6;border-color:#b25e09}.sem.verde{color:#0b5a38;background:#e0f5ea;border-color:#067647}
.pn{display:inline-block;padding:0 6px;border-radius:4px;border:1px solid;font-weight:600}ul{margin:0;padding-left:15px}li,td,.pn{overflow-wrap:anywhere}li{margin:1px 0}.mas,.vacio{margin:2px 0 0;color:#475467;font-style:italic}.dos{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}
.pie{margin-top:8px;border-top:1px solid #98a2b3;padding-top:4px;color:#475467;font-size:9.5px}.pie p{margin:1px 0}@media print{.hoja{max-width:none;padding:0}}`;
  return `<!doctype html><html lang="${o.idioma}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(tr('Reporte ejecutivo'))} · ${esc(r.titulo)} · ${r.hoy}</title><style>${css}</style></head>
<body><main class="hoja" aria-label="${esc(tr('Reporte ejecutivo'))}"><div class="cab"><div><h1>${esc(tr('Reporte ejecutivo'))} · ${esc(r.titulo)}</h1><div class="sub">${esc(fechaLarga(r.hoy))}</div></div><div>${sem(g.semaforo)}<div class="sub" style="text-align:right">${esc(tr('Semáforo global'))}</div></div></div>
<div class="glob"><span class="pct">${g.pct}%</span>${barra(g.pct, 'gr')}<span>${esc(tr('{h} de {n} actividades terminadas', { h: g.terminadas, n: g.medibles }))} · ${esc(tr('{n} {n|proyecto|proyectos}', { n: g.proyectos }))} · ${esc(tr('{n} {n|vencida|vencidas}', { n: g.vencidas }))} · ${esc(tr('{n} {n|bloqueada|bloqueadas}', { n: g.bloqueadas }))}</span></div>
<h2>${esc(tr('Proyectos'))}</h2><table><thead><tr><th>${esc(tr('Semáforo'))}</th><th>${esc(tr('Proyecto'))}</th><th class="n">${esc(tr('Avance'))}</th><th class="n">${esc(tr('Tiempo'))}</th><th class="n">${esc(tr('Vencidas'))}</th><th class="n">${esc(tr('Bloqueadas'))}</th><th>${esc(tr('Motivo'))}</th></tr></thead><tbody>${filas || `<tr><td colspan="7" class="vacio">${esc(tr('No hay proyectos que incluir.'))}</td></tr>`}</tbody></table>${r.omitidas ? `<p class="mas">${esc(masOmitidas(r))}</p>` : ''}
<div class="dos"><section><h2>${esc(tr('Hitos: vencidos y próximos {n} días', { n: DIAS_HITOS }))}</h2>${lista(r.hitos.map(h => `<b>${h.estado === 'Vencido' ? '▲' : '◆'} ${esc(h.nombre)}</b> ${chip(h.proyecto, h.color)} ${esc(fecha(h.fecha))} · ${esc(textoHito(h))}`), tr('Ninguno.'), r.hitosOmitidos)}</section>
<section><h2>${esc(tr('Personas con mayor carga'))}</h2>${lista(r.personas.map(p => `<b>${p.saturada ? '▲' : '●'} ${esc(p.persona)}</b> ${esc(tr('pico {h} h de {c} h (semana del {f})', { h: p.pico, c: p.capacidad, f: fecha(p.semana) }))} · ${esc(unir(p.proyectos))}`), tr('Nadie con carga pendiente.'), r.personasOmitidas)}</section></div>
<h2>${esc(tr('Riesgos'))}</h2>${lista(r.riesgos.map(a => `${a.gravedad === 'alta' ? '▲' : '◆'} ${esc(textoRiesgo(a))}`), tr('Sin riesgos que reportar.'), r.riesgosOmitidos)}
<div class="pie">${pie(r).map(x => `<p>${esc(x)}</p>`).join('')}<p>${esc(tr('Semáforo: rojo = ritmo atrasado o hito vencido; ámbar = ritmo en riesgo, vencidas, bloqueadas o hito en riesgo; verde = sin nada de eso.'))}</p><p>${esc(o.nombreApp)} v${esc(o.version)}</p></div></main></body></html>`;
}
