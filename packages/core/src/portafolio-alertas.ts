import { calcularCarga } from './vistas';
import { infoHito } from './hitos';
import { partesNegocio } from './proyectos';
import { resumenProyecto } from './portafolio';
import { bloqueada } from './dependencias';
import { cerrada, vencida } from './utilidades';
import type { Actividad, Documento } from './tipos';

/**
 * Conflictos de carga entre proyectos y alertas del Resumen del Portafolio. Reglas puras y deterministas (la fecha `hoy` se
 * inyecta); no cambian el formato del .md.
 *
 * REGLA DE SOBRECARGA ENTRE PROYECTOS. Se reutiliza el cálculo de la vista Carga (`calcularCarga`): las horas pendientes de cada
 * persona por semana salen del tamaño de sus actividades abiertas (XS 1 h … XL 40 h) repartidas en los días hábiles. Una persona
 * está sobreasignada entre varios proyectos en una semana cuando su carga TOTAL de esa semana supera su capacidad (la que el equipo
 * ya usa en Carga: `mdexa.capacidad`, 40 h por omisión) y esa semana le toca trabajo de DOS O MÁS proyectos. (Una semana
 * saturada con un solo proyecto ya se marca en Carga; aquí interesa lo que ningún proyecto ve por separado.) Las actividades sin
 * responsable no cuentan. Sólo se miran las semanas de la ventana (por omisión 4, desde la semana de `hoy`).
 */
export const CAPACIDAD_CARGA = 40;
export const SEMANAS_CONFLICTO = 4;

export interface AporteProyecto { proyecto: string; h: number; n: number }
export interface ConflictoCarga {
  persona: string;
  /** Lunes de la semana */
  semana: string;
  total: number; capacidad: number;
  /** Lo que aporta cada proyecto esa semana (horas y actividades), de más a menos horas */
  desglose: AporteProyecto[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const proyectoDe = (a: Actividad) => partesNegocio(a.negocio).proyecto;

/** Semanas en que una persona supera su capacidad con trabajo de varios proyectos. `acts` son las del documento fusionado (negocio «Proyecto › Negocio»). */
export function conflictosDeCarga(acts: Actividad[], hoy: string, capacidad: number = CAPACIDAD_CARGA, nSemanas: number = SEMANAS_CONFLICTO): ConflictoCarga[] {
  const cap = capacidad > 0 ? capacidad : CAPACIDAD_CARGA;
  const total = calcularCarga(acts, hoy, nSemanas);
  const porProyecto = new Map<string, ReturnType<typeof calcularCarga>>();
  const grupos = new Map<string, Actividad[]>();
  for (const a of acts) { const p = proyectoDe(a); grupos.set(p, [...(grupos.get(p) ?? []), a]); }
  for (const [p, l] of grupos) porProyecto.set(p, calcularCarga(l, hoy, nSemanas));
  const out: ConflictoCarga[] = [];
  for (const f of total.filas) {
    if (!f.p) continue;
    f.celdas.forEach((c, k) => {
      if (c.h <= cap) return;
      const desglose: AporteProyecto[] = [];
      for (const [proyecto, r] of porProyecto) {
        const x = r.filas.find(y => y.p === f.p)?.celdas[k];
        if (x && x.h > 0) desglose.push({ proyecto, h: r1(x.h), n: x.acts.length });
      }
      if (desglose.length < 2) return;
      desglose.sort((a, b) => b.h - a.h || a.proyecto.localeCompare(b.proyecto, 'es'));
      out.push({ persona: f.p, semana: total.semanas[k]!, total: r1(c.h), capacidad: cap, desglose });
    });
  }
  return out.sort((a, b) => a.persona.localeCompare(b.persona, 'es') || a.semana.localeCompare(b.semana));
}

/* ---------------- alertas del Resumen ---------------- */

export type TipoAlerta = 'atrasado' | 'sobrecarga' | 'hito' | 'sinResponsable' | 'bloqueadas';
export type GravedadAlerta = 'alta' | 'media';
export interface Alerta {
  /** Estable (sirve de clave y para pruebas) */
  id: string;
  tipo: TipoAlerta; gravedad: GravedadAlerta;
  proyecto?: string; persona?: string;
  /** Cuántas: vencidas, bloqueadas, semanas en conflicto… */
  n: number;
  /** atrasado: el texto del ritmo; hito: el nombre y su estado */
  texto?: string; estadoHito?: 'Vencido' | 'En riesgo'; fecha?: string; hitoId?: number;
  /** sobrecarga: la peor semana */
  semana?: string; total?: number; capacidad?: number; desglose?: AporteProyecto[];
}

export interface EntradaAlertas {
  /** Cada proyecto con su documento propio (negocios sin prefijo) */
  proyectos: { ref: string; nombre: string; doc: Documento | null }[];
  /** Actividades del documento fusionado (negocio «Proyecto › Negocio») */
  actividades: Actividad[];
  hoy: string; ahora?: number;
  capacidad?: number; semanas?: number;
}

const ORDEN_TIPO: Record<TipoAlerta, number> = { atrasado: 0, sobrecarga: 1, hito: 2, bloqueadas: 3, sinResponsable: 4 };

/**
 * Qué merece atención en el Resumen. Una alerta por: proyecto atrasado (ritmo en rojo), persona sobrecargada entre varios proyectos,
 * hito vencido o en riesgo, proyecto con actividades vencidas sin responsable y proyecto con actividades bloqueadas por dependencias.
 * Sin nada que avisar devuelve []. Orden: primero las altas; dentro, por tipo y nombre.
 */
export function alertasResumen(e: EntradaAlertas): Alerta[] {
  const out: Alerta[] = [], ahora = e.ahora ?? 0;
  for (const p of e.proyectos) {
    const d = p.doc; if (!d) continue;
    const r = resumenProyecto(d, e.hoy, ahora);
    if (r.ritmo?.cls === 'es-rojo') out.push({ id: `atrasado:${p.ref}`, tipo: 'atrasado', gravedad: 'alta', proyecto: p.nombre, n: r.conteos.vencidas, texto: r.ritmo.txt });
    for (const h of d.hitos) {
      const i = infoHito(d, h, e.hoy);
      if (i.estado === 'Vencido' || i.estado === 'En riesgo') out.push({ id: `hito:${p.ref}:${h.id}`, tipo: 'hito', gravedad: i.estado === 'Vencido' ? 'alta' : 'media', proyecto: p.nombre, n: 1, texto: h.nombre, estadoHito: i.estado, fecha: h.fecha, hitoId: h.id });
    }
    const sinResp = d.actividades.filter(a => vencida(a, e.hoy) && !a.responsable).length;
    if (sinResp) out.push({ id: `sinResponsable:${p.ref}`, tipo: 'sinResponsable', gravedad: 'media', proyecto: p.nombre, n: sinResp });
    const bloq = d.actividades.filter(a => !cerrada(a) && bloqueada(d.actividades, a)).length;
    if (bloq) out.push({ id: `bloqueadas:${p.ref}`, tipo: 'bloqueadas', gravedad: 'media', proyecto: p.nombre, n: bloq });
  }
  const porPersona = new Map<string, ConflictoCarga[]>();
  for (const c of conflictosDeCarga(e.actividades, e.hoy, e.capacidad, e.semanas)) porPersona.set(c.persona, [...(porPersona.get(c.persona) ?? []), c]);
  for (const [persona, cs] of porPersona) {
    const peor = cs.reduce((m, c) => (c.total > m.total ? c : m), cs[0]!);
    out.push({ id: `sobrecarga:${persona}`, tipo: 'sobrecarga', gravedad: peor.total > peor.capacidad * 1.25 ? 'alta' : 'media', persona, n: cs.length, semana: peor.semana, total: peor.total, capacidad: peor.capacidad, desglose: peor.desglose });
  }
  return out.sort((a, b) => Number(a.gravedad === 'media') - Number(b.gravedad === 'media') || ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo] || (a.proyecto ?? a.persona ?? '').localeCompare(b.proyecto ?? b.persona ?? '', 'es') || a.id.localeCompare(b.id));
}

