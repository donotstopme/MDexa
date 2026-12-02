import { calcularNovedades, claveNota, firmaAviso, foto, sinNovedades, type Documento, type Foto, type Nota, type Novedades } from '@mdexa/core';
import type { Local } from '../almacenamiento/local';

/** Lo que se recuerda de cada archivo en este equipo (el mismo registro que usa la `Sesion`: `visto|<archivo>`) */
interface Visto { fecha: string; acts: Foto; notas?: string[]; avisos?: string[] }

export interface ProyectoNov { ref: string; /** Nombre del archivo (así se guarda lo visto) */ archivo: string; doc: Documento }
export interface NovedadesDe { ref: string; nov: Novedades; vistoFecha: string }
export interface EstadoNovedadesPf { proyectos: NovedadesDe[]; total: number; avisos: number; menciones: number; avisosMenciones: number }
const VACIO: EstadoNovedadesPf = { proyectos: [], total: 0, avisos: 0, menciones: 0, avisosMenciones: 0 };

/**
 * Novedades de todos los proyectos del Portafolio. Reutiliza la base «visto» por archivo que ya guarda la `Sesion` (`visto|<archivo>`),
 * así que lo marcado aquí también cuenta al abrir el proyecto solo, y al revés. Es un store externo (subscribe/getSnapshot).
 * Cada cálculo vuelve a leer lo guardado (los proyectos que editas tienen su propia `Sesion` que lo va actualizando).
 */
export class NovedadesPortafolio {
  private estado = VACIO;
  private oyentes = new Set<() => void>();
  private entrada: ProyectoNov[] = [];
  private cola: Promise<unknown> = Promise.resolve();
  private pendiente = 0;
  private usuario = '';

  constructor(private local: Local, private alCambiar?: (ref: string) => void) {}

  subscribe = (f: () => void) => { this.oyentes.add(f); return () => { this.oyentes.delete(f); }; };
  getSnapshot = () => this.estado;
  private set(e: EstadoNovedadesPf) { this.estado = e; this.oyentes.forEach(f => f()); }

  /** Vuelve a calcular con los proyectos y el usuario de ahora; llamadas seguidas se juntan en una sola */
  actualizar(proyectos: ProyectoNov[], usuario: string): Promise<void> {
    this.entrada = proyectos; this.usuario = usuario;
    const n = ++this.pendiente;
    return this.enCola(async () => { if (n === this.pendiente) await this.calcular(); });
  }
  private enCola<T>(f: () => Promise<T>): Promise<T> { const r = this.cola.then(f, f); this.cola = r.catch(() => {}); return r; }
  /** Espera a que termine lo pendiente (pruebas) */
  esperar() { return this.cola; }

  private clave = (archivo: string) => `visto|${archivo}`;
  private base(doc: Documento): Visto {
    return { fecha: new Date().toISOString(), acts: foto(doc.actividades, doc.hitos), notas: doc.notas.map(claveNota), avisos: doc.avisos.map(firmaAviso) };
  }
  /** El registro de un proyecto; la primera vez que se ve, lo que hay ahora es la base (sin novedades) */
  private async leer(p: ProyectoNov): Promise<Visto> {
    const v = await this.local.get<Visto>(this.clave(p.archivo));
    if (v?.acts) return v;
    const b = this.base(p.doc);
    await this.local.set(this.clave(p.archivo), b);
    return b;
  }

  private async calcular() {
    const filas: NovedadesDe[] = [];
    for (const p of this.entrada) {
      const v = await this.leer(p);
      const notas = new Set(v.notas || p.doc.notas.filter(n => n.fecha <= v.fecha).map(claveNota)), avisos = new Set(v.avisos ?? p.doc.avisos.map(firmaAviso));
      filas.push({ ref: p.ref, nov: calcularNovedades(p.doc, v.acts, notas, this.usuario, avisos), vistoFecha: v.fecha });
    }
    const suma = (f: (n: Novedades) => number) => filas.reduce((x, y) => x + f(y.nov), 0);
    const e = { proyectos: filas, total: suma(n => n.total), avisos: suma(n => n.avisos.length), menciones: suma(n => n.menciones.length), avisosMenciones: suma(n => n.avisosMenciones.length) };
    const igual = JSON.stringify(e) === JSON.stringify(this.estado);
    if (!igual) this.set(e);
  }

  private async guardar(p: ProyectoNov, v: Visto) {
    await this.local.set(this.clave(p.archivo), v);
    this.alCambiar?.(p.ref);
  }
  private porRef(ref: string) { return this.entrada.find(x => x.ref === ref); }

  /** Marca como vista una actividad de un proyecto (o todo el proyecto, sin id) */
  marcarVisto(ref: string, id: number | null = null): Promise<void> {
    return this.enCola(async () => {
      const p = this.porRef(ref); if (!p) return;
      const v = await this.leer(p), actual = foto(p.doc.actividades, p.doc.hitos);
      if (id === null) Object.assign(v, this.base(p.doc));
      else { const acts = { ...v.acts }; if (actual[id]) acts[id] = actual[id]!; else delete acts[id]; v.acts = acts; }
      await this.guardar(p, v); await this.calcular();
    });
  }
  /** Todo lo de todos los proyectos pasa a vistos */
  marcarTodo(): Promise<void> {
    return this.enCola(async () => { for (const p of this.entrada) await this.guardar(p, this.base(p.doc)); await this.calcular(); });
  }
  marcarNotasVistas(ref: string, notas: Nota[]): Promise<void> {
    return this.enCola(async () => {
      const p = this.porRef(ref); if (!p) return;
      const v = await this.leer(p);
      v.notas = [...new Set([...(v.notas || p.doc.notas.filter(n => n.fecha <= v.fecha).map(claveNota)), ...notas.map(claveNota)])];
      await this.guardar(p, v); await this.calcular();
    });
  }
  /** Al abrir el tablón de avisos, los de todos los proyectos se dan por vistos */
  marcarAvisosVistos(): Promise<void> {
    return this.enCola(async () => {
      for (const p of this.entrada) { const v = await this.leer(p); v.avisos = p.doc.avisos.map(firmaAviso); await this.guardar(p, v); }
      await this.calcular();
    });
  }
  static vacio = (): Novedades => sinNovedades();
}
