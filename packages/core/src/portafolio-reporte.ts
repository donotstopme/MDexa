import type { Documento } from './tipos';
import type { Fusion } from './portafolio';
import { resumenProyecto, type ResumenProyecto } from './portafolio';
import { restringir } from './portafolio-cambios';
import { analizarReporte, type ActR, type AnalisisReporte } from './reporte';
import { datosSemana, type DatosSemana } from './semanal';
import { N_COLORES_PROYECTO, PALETA_PROYECTOS, asignarColores, elegidosPorNombre } from './proyectos';
import { bloqueada } from './dependencias';
import { dias, hoy as hoyDe, nomCorto } from './utilidades';
import { localeCore, tr } from './i18n';
import { nombreArchivoSeguro, nombresUnicos, type EntradaZip } from './zip';

/** Un proyecto del Portafolio con su propio análisis (el mismo de un reporte de un solo archivo) para armar los bloques por proyecto */
export interface BloqueProyecto {
  clave: string; nombre: string;
  /** Índice en la paleta (`PALETA_PROYECTOS`) */
  color: number;
  /** El proyecto solo, con el negocio como «Proyecto › Negocio» (como en el documento fusionado) y su propia meta */
  doc: Documento;
  x: AnalisisReporte;
  resumen: ResumenProyecto;
  vencidas: ActR[]; bloqueadas: ActR[];
  /** Lo que sigue: las abiertas con fecha fin más cercana (las vencidas primero) */
  proximas: ActR[];
}

/** Colores de los proyectos de un Portafolio, en el orden de `fusion.nombres` */
export const coloresDeFusion = (fusion: Fusion, elegidos?: Readonly<Record<string, number>>): Map<string, number> =>
  asignarColores(fusion.nombres.values(), elegidosPorNombre(fusion.nombres, elegidos));

/** El documento de un proyecto para analizarlo solo: sus actividades y hitos fusionados, su meta real y sus movimientos de bitácora */
export function documentoDeProyecto(fusion: Fusion, clave: string, docs: ReadonlyMap<string, Documento>): Documento {
  const nombre = fusion.nombres.get(clave) ?? clave, d = restringir(fusion, clave), real = docs.get(clave);
  return { ...d, meta: { ...(real?.meta ?? d.meta), proyecto: nombre }, bitacora: fusion.doc.bitacora.filter(e => e.proyecto === nombre), avisos: [], candado: null };
}

export function bloquesProyectos(fusion: Fusion, docs: ReadonlyMap<string, Documento>, h: string = hoyDe(), ahora: number = Date.now(), elegidos?: Readonly<Record<string, number>>): BloqueProyecto[] {
  const colores = coloresDeFusion(fusion, elegidos), out: BloqueProyecto[] = [];
  for (const [clave, nombre] of fusion.nombres) {
    if (!docs.has(clave)) continue;
    const doc = documentoDeProyecto(fusion, clave, docs), x = analizarReporte(doc, h);
    const proximas = [...x.noTerm].sort((a, b) => Number(b.venc) - Number(a.venc) || (a.fin || '9').localeCompare(b.fin || '9') || a.id - b.id).slice(0, 5);
    out.push({
      clave, nombre, color: colores.get(nombre) ?? 0, doc, x, resumen: resumenProyecto(doc, h, ahora), vencidas: x.venc,
      bloqueadas: x.noTerm.filter(a => bloqueada(doc.actividades, a)), proximas,
    });
  }
  return out.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export interface BloqueSemanal { clave: string; nombre: string; color: number; doc: Documento; s: DatosSemana }
/** La semana de cada proyecto por separado */
export function bloquesSemanales(fusion: Fusion, docs: ReadonlyMap<string, Documento>, desp: number, h: string = hoyDe(), elegidos?: Readonly<Record<string, number>>): BloqueSemanal[] {
  const colores = coloresDeFusion(fusion, elegidos);
  return [...fusion.nombres].filter(([c]) => docs.has(c)).map(([clave, nombre]) => {
    const doc = documentoDeProyecto(fusion, clave, docs);
    return { clave, nombre, color: colores.get(nombre) ?? 0, doc, s: datosSemana(doc, desp, h) };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

const fecha = (d: string) => (d ? new Date(d + 'T00:00').toLocaleDateString(localeCore(), { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const celda = (s: unknown) => String(s ?? '').replace(/\|/g, '/').replace(/\r?\n/g, '<br>');
const dd = (n: number) => tr('{n} {n|día|días}', { n });

/** Frase corta de un proyecto: «Avance 40 % (4 de 10) · 2 vencidas · 1 bloqueada» */
export function lineaProyecto(b: BloqueProyecto): string {
  const r = b.resumen;
  return [tr('Avance {p}% ({a} de {m})', { p: r.avance.pct, a: r.avance.terminadas, m: r.avance.medibles }), tr('{n} {n|vencida|vencidas}', { n: b.vencidas.length }), tr('{n} {n|bloqueada|bloqueadas}', { n: b.bloqueadas.length })].join(' · ');
}

/** Sección «Por proyecto» del reporte en Markdown: un bloque por proyecto con avance, vencidas, bloqueadas, hitos y próximos pasos */
export function seccionProyectosMd(bloques: BloqueProyecto[], h: string = hoyDe()): string {
  if (!bloques.length) return '';
  let m = `\n## ${tr('Por proyecto')}\n`;
  for (const b of bloques) {
    const r = b.resumen, c = r.conteos;
    m += `\n### ${celda(b.nombre)}\n\n- **${tr('Avance')}:** ${tr('{a} de {b} actividades terminadas ({p}%, sin contar backlog ni canceladas)', { a: r.avance.terminadas, b: r.avance.medibles, p: r.avance.pct })}\n`;
    if (r.ritmo) m += `- **${tr('Ritmo')}:** ${r.ritmo.txt}\n`;
    m += `- ${tr('Actividades')}: ${c.total} · ${tr('En progreso')}: ${c.enProgreso} · ${tr('Vencidas')}: ${b.vencidas.length} · ${tr('Bloqueadas')}: ${b.bloqueadas.length}\n`;
    if (r.proximosHitos.length) m += `- **${tr('Hitos')}:** ${r.proximosHitos.map(x => `${celda(x.nombre)} (${fecha(x.fecha) || tr('sin fecha')} · ${tr(x.estado)} · ${x.pct}%)`).join('; ')}\n`;
    if (b.proximas.length) m += `\n**${tr('Próximos pasos')}:**\n` + b.proximas.map(a => `- ${a.venc ? `**${tr('Vencida')}** · ` : ''}${celda(a.actividad.split('\n')[0])}${a.responsable ? ` — ${celda(a.responsable)}` : ''}${a.fin ? ` · ${tr('fin {f}', { f: fecha(a.fin) })}` : ''}${a.venc && a.fin ? ` (${dd(dias(a.fin, h))})` : ''}`).join('\n') + '\n';
  }
  return m;
}

/** Bloque por proyecto del reporte semanal, en texto plano o en HTML con estilos en línea (el borde lleva el color del proyecto) */
export function seccionSemanalProyectos(bloques: BloqueSemanal[], html: boolean, esc: (s: unknown) => string): string {
  if (!bloques.length) return '';
  const linea = (b: BloqueSemanal) => {
    const x = b.s.x;
    return [tr('Avance {p}% ({a} de {m})', { p: x.pctAv, a: x.terminadas, m: x.medibles }), tr('{n} {n|terminada|terminadas} esta semana', { n: b.s.terminadas.length }), tr('{n} {n|atrasada|atrasadas}', { n: b.s.atrasadas.length }),
      tr('{n} {n|bloqueada|bloqueadas}', { n: b.s.bloq.length }), tr('{n} en progreso', { n: b.s.enCurso.length }), tr('{n} {n|viene|vienen}', { n: b.s.viene.length })].join(' · ');
  };
  const tit = tr('Por proyecto');
  if (!html) return `${tit.toLocaleUpperCase(localeCore())}\n${bloques.map(b => `  • ${b.nombre} — ${linea(b)}${b.s.atrasadas.length ? '\n' + b.s.atrasadas.slice(0, 3).map(a => `      ! ${nomCorto(a)}${a.fin ? ` (${fecha(a.fin)})` : ''}`).join('\n') : ''}`).join('\n')}\n`;
  return `<h3 style="font-size:15px;margin:18px 0 6px">${tit}</h3>${bloques.map(b => {
    const p = PALETA_PROYECTOS[b.color % N_COLORES_PROYECTO].claro;
    return `<div style="border-left:4px solid ${p.pt};background:${p.bg};padding:6px 10px;margin:0 0 6px;border-radius:4px"><b style="color:${p.fg}">${esc(b.nombre)}</b><br><span style="color:#475467">${esc(linea(b))}</span>${b.s.atrasadas.length ? `<ul style="margin:4px 0 0;padding-left:18px">${b.s.atrasadas.slice(0, 3).map(a => `<li>${esc(nomCorto(a))}${a.fin ? ` <span style="color:#667085">(${esc(fecha(a.fin))})</span>` : ''}</li>`).join('')}</ul>` : ''}</div>`;
  }).join('')}`;
}

/** Un archivo de la descarga «Un archivo por proyecto»: su título, su Markdown y su HTML */
export interface ArchivoReporte { titulo: string; md: string; html: string }

/**
 * Entradas del .zip de un reporte del Portafolio: el resumen global, un .md y un .html por proyecto y un `indice.md`.
 * Los nombres no dependen del idioma ni del contenido (sólo del nombre del proyecto, sin acentos ni caracteres raros, únicos y con
 * un número de orden): `resumen-global`, `01-alfa`, `02-beta`, `indice.md`.
 */
export function entradasZipReporte(global: ArchivoReporte, proyectos: ArchivoReporte[], tituloIndice: string, fecha: Date = new Date(), ejecutivo?: ArchivoReporte): EntradaZip[] {
  const bases = nombresUnicos(proyectos.map((p, i) => `${String(i + 1).padStart(2, '0')}-${nombreArchivoSeguro(p.titulo, 'proyecto')}`), ['resumen-global', 'indice', 'reporte-ejecutivo']);
  const e: EntradaZip[] = [{ nombre: 'resumen-global.md', datos: global.md, fecha }, { nombre: 'resumen-global.html', datos: global.html, fecha }];
  proyectos.forEach((p, i) => { e.push({ nombre: `${bases[i]}.md`, datos: p.md, fecha }, { nombre: `${bases[i]}.html`, datos: p.html, fecha }); });
  if (ejecutivo) e.push({ nombre: 'reporte-ejecutivo.md', datos: ejecutivo.md, fecha }, { nombre: 'reporte-ejecutivo.html', datos: ejecutivo.html, fecha });
  const enlace = (t: string, base: string) => `- ${celda(t)}: [.html](${base}.html) · [.md](${base}.md)`;
  const indice = `# ${tituloIndice}\n\n${[enlace(global.titulo, 'resumen-global'), ...(ejecutivo ? [enlace(ejecutivo.titulo, 'reporte-ejecutivo')] : []), ...proyectos.map((p, i) => enlace(p.titulo, bases[i]!))].join('\n')}\n`;
  e.push({ nombre: 'indice.md', datos: indice, fecha });
  return e;
}
