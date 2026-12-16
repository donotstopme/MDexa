import type { Respaldo } from '@mdexa/core';
import { VERSION_MDEXA, aplicarCambioFusion, candadoVigente, copiarAOtroProyecto, fusionar, hayCambios, quitarMovidas, restringir, tr, TTL_CANDADO, type Documento, type Fusion, type Rechazada, type ResultadoCopia } from '@mdexa/core';
import type { AlmacenPortafolios } from '../almacenamiento/portafolios';
import type { Almacenamiento } from '../almacenamiento/tipos';
import { almacenDeRef } from '../almacenamiento/portafolios-ref';
import { localEnMemoria, type Local } from '../almacenamiento/local';
import { Sesion, type Interaccion } from './sesion';
import type { StorePortafolios } from './portafolio';

/** Tiempo sin cambios tuyos en un proyecto tras el cual se suelta solo */
export const INACTIVIDAD_SUELTA = 5 * 60e3;

type Que = NonNullable<Parameters<Sesion['editarSinTomar']>[1]>;

export interface EstadoEditor {
  /** Documento combinado para las vistas: usa el de la sesión en los proyectos tomados (más fresco) y el del store en los demás */
  fusion: Fusion;
  /** Proyectos que tienes tomados ahora: ref -> desde cuándo (ISO, del candado) */
  tomados: ReadonlyMap<string, string>;
  /** Proyectos donde falló el permiso de escritura la última vez */
  sinPermiso: ReadonlySet<string>;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
}

interface Resultado { ref: string; nombre: string; ok: boolean; esperadas: number; aplicadas: number; motivo: string }
/** `atomico`: un cambio entre dos proyectos (mover) sólo se deshace o rehace completo, nunca a medias */
interface Grupo { items: { ref: string; epoca: number }[]; atomico?: boolean }

export interface ResultadoMover { ok: boolean; movidas: number; rechazadas: Rechazada[]; sinDependencias: number; sinHito: number; /** Quedaron en los dos proyectos: se copiaron pero no se pudieron quitar del origen */ duplicadas: boolean; motivo: string }

const J = (x: unknown) => JSON.stringify(x);
/** Cuántas actividades difieren entre dos documentos del mismo proyecto (1 si sólo cambió otra cosa) */
export function contarCambios(antes: Documento, despues: Documento): number {
  const a = new Map(antes.actividades.map(x => [x.id, J(x)])), d = new Map(despues.actividades.map(x => [x.id, J(x)]));
  let n = 0;
  for (const [id, v] of d) if (a.get(id) !== v) n++;
  for (const id of a.keys()) if (!d.has(id)) n++;
  return n || (hayCambios(antes, despues) ? 1 : 0);
}

export interface OpcionesEditor {
  almacen: AlmacenPortafolios;
  store: StorePortafolios;
  ui: Interaccion;
  /** Nombre de quien edita (se lee cada vez: puede cambiar mientras tanto) */
  usuario(): string;
  guardarUsuario?(u: string): void;
  local?: Local;
  latidoMs?: number;
  inactividadMs?: number;
  ahora?: () => number;
}

/**
 * Edición dentro del Portafolio: una `Sesion` por proyecto (con su propio candado, latido y escritura en cola), creadas al
 * primer cambio. Cada proyecto se toma solo al primer cambio tuyo y se suelta solo tras `INACTIVIDAD_SUELTA` sin cambios.
 * Implementa `Edicion` (`editar`) para las vistas, que trabajan sobre el documento combinado; lo editado se reparte a cada
 * proyecto con `aplicarCambioFusion` sobre su documento fresco. El historial de deshacer es uno solo, en orden.
 */
export class EditorPortafolio {
  private estado: EstadoEditor;
  private oyentes = new Set<() => void>();
  private sesiones = new Map<string, Sesion>();
  private modoPrevio = new Map<string, string>();
  private epoca = new Map<string, number>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private errorPrevio = new Map<string, { err: string; t: number }>();
  private ultimo = new Map<string, number>();
  private sinPermiso = new Set<string>();
  private pila: Grupo[] = [];
  private futuras: Grupo[] = [];
  private cola: Promise<unknown> = Promise.resolve();
  private entradas: (Documento | undefined)[] = [];
  private refsEntradas = '';
  private readonly ahora: () => number;
  private readonly inactividad: number;
  private readonly local: Local;
  private desuscribir: () => void;

  constructor(private op: OpcionesEditor) {
    this.ahora = op.ahora ?? (() => Date.now());
    this.inactividad = op.inactividadMs ?? INACTIVIDAD_SUELTA;
    this.local = op.local ?? localEnMemoria();
    this.estado = { fusion: fusionar([]), tomados: new Map(), sinPermiso: new Set(), puedeDeshacer: false, puedeRehacer: false };
    this.desuscribir = op.store.subscribe(() => this.recalcular());
    this.recalcular();
  }

  subscribe = (f: () => void) => { this.oyentes.add(f); return () => { this.oyentes.delete(f); }; };
  getSnapshot = () => this.estado;

  /* ---------- derivados ---------- */

  private proyectos() { return this.op.store.getSnapshot().proyectos; }
  private enEdicion(ref: string) { return this.sesiones.get(ref)?.getSnapshot().modo === 'edicion'; }
  /** ¿Lo tienes tomado? */
  tomado(ref: string) { return this.enEdicion(ref); }
  nombreDe(ref: string) { const p = this.proyectos().find(x => x.ref === ref); return p ? nombreVivo(p, this.docDe(ref)) : ref; }
  /** Documento real del proyecto (con ids originales): el de la sesión si lo tienes tomado, si no el último leído */
  docDe(ref: string): Documento | null {
    const s = this.sesiones.get(ref);
    if (s && s.getSnapshot().modo === 'edicion' && s.getSnapshot().doc) return s.getSnapshot().doc;
    return this.proyectos().find(p => p.ref === ref)?.doc ?? null;
  }

  private recalcular() {
    const ps = this.proyectos().filter(p => p.doc);
    const docs = ps.map(p => this.docDe(p.ref) ?? undefined);
    const nombres = ps.map((p, i) => nombreVivo(p, docs[i]));   // el nombre sigue al documento que se está editando (cambiar la meta lo renombra al instante)
    const refs = ps.map((p, i) => `${p.ref}\0${nombres[i]}`).join('\n');
    const tomados = new Map<string, string>();
    for (const [ref, s] of this.sesiones) { const x = s.getSnapshot(); if (x.modo === 'edicion') tomados.set(ref, x.doc?.candado?.desde ?? ''); }
    const mismos = refs === this.refsEntradas && docs.length === this.entradas.length && docs.every((d, i) => d === this.entradas[i]);
    let fusion = this.estado.fusion;
    if (!mismos) {
      fusion = fusionar(ps.map((p, i) => ({ clave: p.ref, nombre: nombres[i]!, doc: docs[i]! })), this.estado.fusion);
      this.entradas = docs; this.refsEntradas = refs;
    }
    const puedeDeshacer = this.pila.length > 0, puedeRehacer = this.futuras.length > 0;
    const e = this.estado;
    const igualT = tomados.size === e.tomados.size && [...tomados].every(([k, v]) => e.tomados.get(k) === v);
    const igualP = this.sinPermiso.size === e.sinPermiso.size && [...this.sinPermiso].every(k => e.sinPermiso.has(k));
    if (fusion === e.fusion && igualT && igualP && puedeDeshacer === e.puedeDeshacer && puedeRehacer === e.puedeRehacer) return;
    this.estado = { fusion, tomados: igualT ? e.tomados : tomados, sinPermiso: igualP ? e.sinPermiso : new Set(this.sinPermiso), puedeDeshacer, puedeRehacer };
    this.oyentes.forEach(f => f());
  }

  private enCola<T>(f: () => Promise<T>): Promise<T> {
    const r = this.cola.then(f, f);
    this.cola = r.catch(() => {});
    return r;
  }

  /** Espera a que terminen las operaciones y las escrituras pendientes (pruebas y cierre) */
  async esperar() {
    await this.cola;
    await Promise.all([...this.sesiones.values()].map(s => s.esperar()));
    await this.cola;
  }

  /* ---------- sesiones ---------- */

  private ui(nombre: () => string): Interaccion {
    const silenciar = (m: string) => m === tr('Archivo tomado. Nadie más puede editarlo hasta que lo sueltes.') || m === tr('Archivo liberado') || m === tr('Archivo actualizado');
    return {
      confirmar: m => this.op.ui.confirmar(`«${nombre()}»\n\n${m}`),
      avisar: m => { if (!silenciar(m)) this.op.ui.avisar(`«${nombre()}»: ${m}`); },
      pedirUsuario: () => this.op.ui.pedirUsuario(),
    };
  }

  private almacenes = new Map<string, Almacenamiento>();
  /** El almacenamiento de ESE proyecto (el mismo para su sesión y para el visor de imágenes: comparten las URL ya creadas) */
  almacenDe(ref: string): Almacenamiento {
    let a = this.almacenes.get(ref);
    if (!a) { a = almacenDeRef(this.op.almacen, ref, this.proyectos().find(x => x.ref === ref)?.archivo ?? ref); this.almacenes.set(ref, a); }
    return a;
  }

  /** La sesión del proyecto (se crea y lee la primera vez); null si no se pudo abrir */
  private async sesionDe(ref: string): Promise<Sesion | null> {
    let s = this.sesiones.get(ref);
    if (s) return s;
    if (this.op.store.esArchivado(ref)) { this.op.ui.avisar(tr('«{p}» está archivado: desarchívalo para editarlo.', { p: this.nombreDe(ref) })); return null; }   // un archivado no se edita ni toma candado por el Portafolio
    const p = this.proyectos().find(x => x.ref === ref);
    s = new Sesion({
      almacen: this.almacenDe(ref), ui: this.ui(() => this.nombreDe(ref)), usuario: this.op.usuario(),
      guardarUsuario: this.op.guardarUsuario, latidoMs: this.op.latidoMs, local: this.local,
      inactividadMs: 0,   // la suelta por inactividad la maneja el editor (con su aviso y su contabilidad)
    });
    if (!(await s.abrirRef(ref))) { s.destruir(); return null; }
    this.sesiones.set(ref, s); this.modoPrevio.set(ref, s.getSnapshot().modo);
    s.subscribe(() => this.alCambiarSesion(ref));
    return s;
  }

  /** Una sesión que dejó de estar en edición sin que la soltaras (alguien tomó el archivo, versión nueva…) */
  private alCambiarSesion(ref: string) {
    // Un error de guardado de un proyecto (archivo que ya no existe, volumen desmontado, sin permiso) no tiene banner propio en el Portafolio: se avisa aquí
    const err = this.sesiones.get(ref)?.getSnapshot().error ?? null;
    const previo = this.errorPrevio.get(ref), ahora = Date.now();
    if (err && (err !== previo?.err || ahora - previo.t > 5000)) { this.op.ui.avisar(`«${this.nombreDe(ref)}»: ${err}`); this.errorPrevio.set(ref, { err, t: ahora }); }   // el mismo error se repite si pasaron >5 s (otro intento fallido)
    else if (!err) this.errorPrevio.delete(ref);
    const modo = this.sesiones.get(ref)?.getSnapshot().modo, antes = this.modoPrevio.get(ref);
    if (modo && modo !== antes) {
      this.modoPrevio.set(ref, modo);
      if (modo === 'lectura') { this.apagar(ref); void this.op.store.actualizarProyecto(ref); }
    }
    this.recalcular();
  }
  private apagar(ref: string) {
    const t = this.timers.get(ref); if (t) clearTimeout(t);
    this.timers.delete(ref); this.ultimo.delete(ref);
    this.epoca.set(ref, (this.epoca.get(ref) ?? 0) + 1);
  }

  private async asegurarUsuario(): Promise<boolean> {
    if (this.op.usuario().trim()) return true;
    const n = (await this.op.ui.pedirUsuario())?.trim();
    if (!n) return false;
    this.op.guardarUsuario?.(n);
    return true;
  }

  private motivoNoTomado(s: Sesion): string {
    const x = s.getSnapshot();
    if (x.masNuevo) return tr('es de una versión más nueva de MDexa');
    const c = x.doc?.candado, yo = this.op.usuario();
    if (c && c.usuario !== yo) return candadoVigente(c, this.ahora(), TTL_CANDADO) ? tr('lo está editando {u}', { u: c.usuario }) : tr('{u} lo dejó tomado y no lo confirmaste', { u: c.usuario });
    return tr('no se pudo tomar');
  }

  /** Toma el proyecto si hace falta. Devuelve null si quedó tomado, o el motivo por el que no. */
  private async asegurarTomado(ref: string): Promise<string | null> {
    if (this.enEdicion(ref)) return null;
    if (this.op.store.esArchivado(ref)) return tr('está archivado');
    if (!this.op.almacen.disponible()) return tr('este navegador no permite escribir archivos');
    if (!(await this.asegurarUsuario())) return tr('falta tu nombre');
    const s = await this.sesionDe(ref);
    if (!s) return tr('no se pudo abrir');
    let permiso = false;
    try { permiso = await this.op.almacen.permisoEscritura(ref); } catch { /* sin permiso */ }
    if (!permiso) { this.sinPermiso.add(ref); this.recalcular(); return tr('sin permiso de escritura'); }
    this.sinPermiso.delete(ref);
    await s.tomar();
    if (!this.enEdicion(ref)) { const m = this.motivoNoTomado(s); void this.op.store.actualizarProyecto(ref); this.recalcular(); return m; }
    this.modoPrevio.set(ref, 'edicion');
    this.armar(ref);
    this.op.ui.avisar(tr('Tomado «{p}»: se suelta solo tras {m} min sin cambios tuyos', { p: this.nombreDe(ref), m: Math.round(this.inactividad / 60e3) }));
    this.recalcular();
    return null;
  }

  /** (Re)inicia la cuenta de inactividad de un proyecto: se llama con cada cambio tuyo */
  private armar(ref: string) {
    this.ultimo.set(ref, this.ahora());
    const t = this.timers.get(ref); if (t) clearTimeout(t);
    this.timers.set(ref, setTimeout(() => void this.alVencer(ref), this.inactividad));
  }
  private alVencer(ref: string) {
    return this.enCola(async () => {
      if (!this.enEdicion(ref)) return;
      const falta = this.inactividad - (this.ahora() - (this.ultimo.get(ref) ?? 0));
      if (falta > 0) { this.timers.set(ref, setTimeout(() => void this.alVencer(ref), falta)); return; }   // hubo un cambio mientras esperaba su turno
      await this.soltarInterno(ref);
      this.op.ui.avisar(tr('Soltado «{p}» por inactividad. Se vuelve a tomar solo cuando hagas un cambio.', { p: this.nombreDe(ref) }));
    });
  }

  private async soltarInterno(ref: string) {
    const s = this.sesiones.get(ref);
    if (!s) return;
    if (this.enEdicion(ref)) { await s.soltar(); this.modoPrevio.set(ref, 'lectura'); }
    this.apagar(ref);
    await this.op.store.actualizarProyecto(ref);
    this.recalcular();
  }

  /* ---------- tomar y soltar a mano ---------- */

  tomar(ref: string): Promise<boolean> {
    return this.enCola(async () => {
      const m = await this.asegurarTomado(ref);
      if (m) this.op.ui.avisar(tr('No se pudo tomar «{p}»: {m}.', { p: this.nombreDe(ref), m }));
      return !m;
    });
  }
  soltar(ref: string): Promise<void> { return this.enCola(() => this.soltarInterno(ref)); }
  /** Suelta todo lo que tengas tomado (al cerrar el Portafolio o la pestaña) */
  soltarTodos(): Promise<void> {
    return this.enCola(async () => { for (const ref of [...this.sesiones.keys()]) await this.soltarInterno(ref); });
  }
  /** Un candado que quedó a tu nombre sin sesión (recargaste mientras editabas): lo libera */
  liberarPropio(ref: string): Promise<void> {
    return this.enCola(async () => {
      if (!this.op.almacen.disponible() || !(await this.asegurarUsuario())) return;
      const s = await this.sesionDe(ref); if (!s) return;
      await s.liberar(); await this.op.store.actualizarProyecto(ref); this.recalcular();
    });
  }

  /* ---------- editar ---------- */

  private registrar(grupo: Grupo) {
    if (!grupo.items.length) return;
    this.pila.push(grupo); this.futuras = [];
    this.recalcular();
  }
  private epocaDe(ref: string) { return this.epoca.get(ref) ?? 0; }

  /**
   * Aplica un cambio sobre el documento combinado (ids globales). Para cada proyecto afectado toma el proyecto si hace falta
   * y escribe sólo ese archivo; lo que no se pueda (lo edita otra persona, falta permiso) no se aplica y se cuenta en el aviso.
   */
  editar = (fn: (d: Documento) => Documento): void => {
    const fusion = this.estado.fusion;
    const trabajos: { ref: string; antes: Documento; despues: Documento; esperadas: number }[] = [];
    for (const ref of new Set([...fusion.origen.values()].map(o => o.clave))) {
      const antes = restringir(fusion, ref), despues = fn(antes);
      if (hayCambios(antes, despues)) trabajos.push({ ref, antes, despues, esperadas: contarCambios(antes, despues) });
    }
    if (!trabajos.length) return;
    void this.enCola(async () => {
      const grupo: Grupo = { items: [] }, res: Resultado[] = [];
      for (const t of trabajos) {
        const nombre = this.nombreDe(t.ref), r: Resultado = { ref: t.ref, nombre, ok: false, esperadas: t.esperadas, aplicadas: 0, motivo: '' };
        res.push(r);
        r.motivo = (await this.asegurarTomado(t.ref)) ?? '';
        if (r.motivo) continue;
        r.ok = true;
        const s = this.sesiones.get(t.ref)!, antes = s.getSnapshot().doc!;
        s.editar(d => aplicarCambioFusion(fusion, t.ref, t.antes, t.despues, d));
        const despues = s.getSnapshot().doc!;
        r.aplicadas = despues === antes ? 0 : contarCambios(antes, despues);
        if (despues !== antes) { grupo.items.push({ ref: t.ref, epoca: this.epocaDe(t.ref) }); this.armar(t.ref); }
      }
      this.registrar(grupo);
      this.informar(res);
    });
  };

  /** Cambio sobre UN proyecto con su documento real (formularios y diálogos de una actividad): toma el proyecto si hace falta */
  editarEn(ref: string, fn: (d: Documento) => Documento): Promise<boolean> {
    return this.enCola(async () => {
      const m = await this.asegurarTomado(ref);
      if (m) { this.op.ui.avisar(tr('No se pudo cambiar «{p}»: {m}.', { p: this.nombreDe(ref), m })); return false; }
      const s = this.sesiones.get(ref)!, antes = s.getSnapshot().doc;
      s.editar(fn);
      if (s.getSnapshot().doc === antes) return true;
      this.armar(ref); this.registrar({ items: [{ ref, epoca: this.epocaDe(ref) }] });
      return true;
    });
  }

  /**
   * Cambia el nombre y la meta de UN proyecto (toma el proyecto si hace falta). Al terminar relee ese proyecto para que tarjetas,
   * selector y migas muestren el nombre nuevo al instante. Los colores no se pierden: se guardan por ref, no por nombre.
   */
  async editarMeta(ref: string, fn: (d: Documento) => Documento): Promise<boolean> {
    const ok = await this.editarEn(ref, fn);
    if (!ok) return false;
    await this.sesiones.get(ref)?.esperar();
    await this.op.store.actualizarProyecto(ref);
    return true;
  }

  /** Escritura que no necesita tener el proyecto tomado (notas, subtareas): igual que en la vista normal, por proyecto */
  editarSinTomar(ref: string, fn: (d: Documento) => Documento, que: Que): Promise<boolean> {
    return this.enCola(async () => {
      if (this.enEdicion(ref)) { const s = this.sesiones.get(ref)!, a = s.getSnapshot().doc; s.editar(fn); if (s.getSnapshot().doc !== a) { this.armar(ref); this.registrar({ items: [{ ref, epoca: this.epocaDe(ref) }] }); } return true; }
      if (!this.op.almacen.disponible()) return false;
      const s = await this.sesionDe(ref); if (!s) return false;
      const ok = await s.editarSinTomar(fn, que);
      await this.op.store.actualizarProyecto(ref);
      this.recalcular();
      return ok;
    });
  }

  /**
   * Imágenes de una actividad de UN proyecto: se guardan en la carpeta `<archivo>-imagenes` de ese proyecto y se anotan en su
   * `## Imágenes` y su bitácora. Como en la vista normal no hace falta tomar el proyecto: si lo tiene otra persona, la `Sesion`
   * del proyecto rechaza con aviso (y quien eligió las imágenes puede reintentar). No entran en el deshacer (igual que en la vista normal).
   */
  agregarImagenes(ref: string, id: number, archivos: File[]): Promise<boolean> {
    return this.cambioImagenes(ref, s => s.agregarImagenes(id, archivos));
  }
  borrarImagen(ref: string, archivo: string): Promise<boolean> {
    return this.cambioImagenes(ref, s => s.borrarImagen(archivo));
  }
  private cambioImagenes(ref: string, op: (s: Sesion) => Promise<boolean>): Promise<boolean> {
    return this.enCola(async () => {
      if (!this.op.almacen.disponible()) return false;
      const s = await this.sesionDe(ref); if (!s) return false;
      const antes = s.getSnapshot().doc, enEd = this.enEdicion(ref);
      const ok = await op(s);
      // Como en la vista normal, las imágenes no entran en el deshacer (su archivo ya está en la carpeta); sí cuentan como actividad tuya
      if (enEd && this.enEdicion(ref)) { if (s.getSnapshot().doc !== antes) this.armar(ref); this.recalcular(); }
      else { await this.op.store.actualizarProyecto(ref); this.recalcular(); }
      return ok;
    });
  }

  /** Vuelve a leer lo «visto» de este equipo de un proyecto (otra parte de la app lo cambió) */
  releerVisto(ref: string): Promise<void> { const s = this.sesiones.get(ref); return s ? s.releerVisto() : Promise.resolve(); }

  /** La `Sesion` de ESE proyecto (se abre sin tomarlo): para ver sus respaldos con la misma base por archivo que la vista normal */
  sesionPara(ref: string): Promise<Sesion | null> { return this.enCola(() => this.sesionDe(ref)); }

  /**
   * Restaura un respaldo de UN proyecto: la propia `Sesion` pide confirmar, toma el proyecto (si lo edita otra persona avisa y no
   * cambia nada), guarda antes un respaldo de lo actual y deja todo en la bitácora. Queda tomado y se suelta solo, como cualquier cambio.
   */
  restaurarRespaldo(ref: string, r: Respaldo): Promise<boolean> {
    return this.enCola(async () => {
      const s = await this.sesionDe(ref); if (!s) return false;
      const ok = await s.restaurar(r);
      if (this.enEdicion(ref)) { this.modoPrevio.set(ref, 'edicion'); this.armar(ref); }
      if (ok) await this.op.store.actualizarProyecto(ref);
      this.recalcular();
      return ok;
    });
  }

  /** Guarda una copia de seguridad del proyecto antes de un cambio grande (importar) */
  async respaldar(ref: string, motivo: string): Promise<void> {
    const s = this.sesiones.get(ref);
    if (s) await s.respaldar(motivo);
  }

  /**
   * Mueve actividades de un proyecto a otro. Se toman los DOS proyectos y, si alguno no se puede tomar (lo edita otra persona,
   * falta permiso), no se hace nada. Primero se escribe el destino (alta con id nuevo, sin dependencias ni hito) y después se
   * borra del origen; si esa segunda escritura falla, quedan en los dos y se avisa. Cada lado deja una nota en su bitácora.
   * Entra al historial de deshacer como un solo paso que sólo se deshace completo.
   */
  moverActividades(origen: string, ids: number[], destino: string): Promise<ResultadoMover> {
    const vacio = (motivo: string, extra: Partial<ResultadoMover> = {}): ResultadoMover => ({ ok: false, movidas: 0, rechazadas: [], sinDependencias: 0, sinHito: 0, duplicadas: false, motivo, ...extra });
    return this.enCola(async () => {
      if (origen === destino) return vacio(tr('el origen y el destino son el mismo proyecto'));
      const eraO = this.enEdicion(origen), eraD = this.enEdicion(destino);
      const soltarNuevos = async () => { if (!eraO && this.enEdicion(origen)) await this.soltarInterno(origen); if (!eraD && this.enEdicion(destino)) await this.soltarInterno(destino); };
      // antes de tocar nada: si alguno ya está tomado por otra persona (según lo último leído), no se hace nada ni se escribe nada
      for (const ref of [origen, destino]) {
        const c = this.docDe(ref)?.candado;
        if (!this.enEdicion(ref) && c && c.usuario !== this.op.usuario() && candadoVigente(c, this.ahora(), TTL_CANDADO)) {
          const m = tr('lo está editando {u}', { u: c.usuario });
          this.op.ui.avisar(tr('No se movió nada: no se pudo tomar «{p}» ({m}).', { p: this.nombreDe(ref), m })); return vacio(m);
        }
      }
      for (const ref of [origen, destino]) {
        const m = await this.asegurarTomado(ref);
        if (m) { await soltarNuevos(); this.op.ui.avisar(tr('No se movió nada: no se pudo tomar «{p}» ({m}).', { p: this.nombreDe(ref), m })); return vacio(m); }
      }
      const so = this.sesiones.get(origen)!, sd = this.sesiones.get(destino)!, usuario = this.op.usuario() || 'Sin nombre';
      const nombreO = this.nombreDe(origen), nombreD = this.nombreDe(destino);
      const fallo = (s: Sesion, antes: string) => { const x = s.getSnapshot(); return x.modo !== 'edicion' || (!!x.error && x.error !== antes); };
      let res: ResultadoCopia | null = null;
      const errD = sd.getSnapshot().error;
      sd.editar(d => { res = copiarAOtroProyecto(so.getSnapshot().doc!, d, ids, nombreO, usuario); return res.movidas.length ? res.doc : d; });
      const r1 = res as ResultadoCopia | null;
      if (!r1 || !r1.movidas.length) {
        await soltarNuevos();
        const motivo = r1?.rechazadas.length ? tr('{n} {n|actividad tiene|actividades tienen} imágenes, que viven en la carpeta de su proyecto y no se copian al otro', { n: r1.rechazadas.length }) : tr('no hay actividades que mover');
        this.op.ui.avisar(tr('No se movió nada: {m}.', { m: motivo }));
        return vacio(motivo, { rechazadas: r1?.rechazadas ?? [] });
      }
      await sd.esperar();
      if (fallo(sd, errD)) {
        if (sd.getSnapshot().modo === 'edicion') { sd.deshacer(); await sd.esperar(); }
        await soltarNuevos();
        this.op.ui.avisar(tr('No se movió nada: no se pudo escribir «{p}». El origen no se tocó.', { p: nombreD }));
        return vacio(tr('no se pudo escribir el destino'), { rechazadas: r1.rechazadas });
      }
      this.armar(destino);
      const errO = so.getSnapshot().error;
      so.editar(d => quitarMovidas(d, r1.movidas, nombreD, usuario));
      await so.esperar();
      if (fallo(so, errO)) {
        this.registrar({ items: [{ ref: destino, epoca: this.epocaDe(destino) }] });
        this.op.ui.avisar(tr('Se copiaron {n} {n|actividad|actividades} a «{d}», pero no se pudieron quitar de «{o}»: quedan en los dos. Quita las del origen a mano; en la bitácora de «{d}» hay una nota.', { n: r1.movidas.length, d: nombreD, o: nombreO }));
        return { ...vacio('', { movidas: r1.movidas.length, rechazadas: r1.rechazadas, sinDependencias: r1.sinDependencias, sinHito: r1.sinHito }), duplicadas: true };
      }
      this.armar(origen);
      this.registrar({ items: [{ ref: destino, epoca: this.epocaDe(destino) }, { ref: origen, epoca: this.epocaDe(origen) }], atomico: true });
      this.recalcular();
      return { ok: true, movidas: r1.movidas.length, rechazadas: r1.rechazadas, sinDependencias: r1.sinDependencias, sinHito: r1.sinHito, duplicadas: false, motivo: '' };
    });
  }

  private informar(res: Resultado[]) {
    const m = res.reduce((n, r) => n + r.esperadas, 0), n = res.reduce((x, r) => x + r.aplicadas, 0), fallos = res.filter(r => !r.ok);
    if (fallos.length) {
      const l = fallos.map(r => tr('«{p}» ({m})', { p: r.nombre, m: r.motivo })).join('; ');
      this.op.ui.avisar(tr('Cambiadas {n} de {m} {m|actividad|actividades}. No se pudo en {l}.', { n, m, l }));
    } else if (n < m) this.op.ui.avisar(tr('Cambiadas {n} de {m} {m|actividad|actividades}: las demás ya no existen o no se pueden cambiar desde el Portafolio (por ejemplo, pasarlas a otro proyecto).', { n, m }));
  }

  /* ---------- deshacer y rehacer (un solo historial, en orden) ---------- */

  deshacer(): void { void this.enCola(() => this.mover(this.pila, this.futuras, 'deshacer')); }
  rehacer(): void { void this.enCola(() => this.mover(this.futuras, this.pila, 'rehacer')); }
  private async mover(de: Grupo[], a: Grupo[], que: 'deshacer' | 'rehacer') {
    const g = de.pop();
    if (!g) { this.op.ui.avisar(que === 'deshacer' ? tr('No hay nada que deshacer') : tr('No hay nada que rehacer')); return; }
    const hechos: Grupo['items'] = [], fuera: string[] = [];
    const valido = (it: Grupo['items'][number]) => { const s = this.sesiones.get(it.ref), x = s?.getSnapshot(); return !!s && x!.modo === 'edicion' && it.epoca === this.epocaDe(it.ref) && (que === 'deshacer' ? x!.puedeDeshacer : x!.puedeRehacer); };
    if (g.atomico && !g.items.every(valido)) {
      this.op.ui.avisar(tr('No se pudo {a} el movimiento entre proyectos: ya soltaste alguno de los dos o lo tomó otra persona.', { a: que === 'deshacer' ? tr('deshacer') : tr('rehacer') }));
      this.recalcular(); return;
    }
    for (const it of que === 'deshacer' ? [...g.items].reverse() : g.items) {
      const s = this.sesiones.get(it.ref), x = s?.getSnapshot();
      const vale = !!s && x!.modo === 'edicion' && it.epoca === this.epocaDe(it.ref) && (que === 'deshacer' ? x!.puedeDeshacer : x!.puedeRehacer);
      if (!vale) { fuera.push(this.nombreDe(it.ref)); continue; }
      if (que === 'deshacer') s.deshacer(); else s.rehacer();
      this.armar(it.ref); hechos.push(it);
    }
    if (hechos.length) a.push({ items: g.items.filter(i => hechos.includes(i)), atomico: g.atomico });
    if (fuera.length) this.op.ui.avisar(tr('No se pudo {a} en {l}: ya lo soltaste o lo tomó otra persona.', { a: que === 'deshacer' ? tr('deshacer') : tr('rehacer'), l: fuera.map(p => `«${p}»`).join(', ') }));
    this.recalcular();
  }

  /** Escribe de inmediato lo pendiente (Ctrl+S) */
  guardarAhora() { for (const s of this.sesiones.values()) s.guardarAhora(); }

  destruir() {
    this.desuscribir();
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    for (const s of this.sesiones.values()) s.destruir();
    this.oyentes.clear();
  }
}

/** Atajo para pruebas y App: ¿el documento es de una versión más nueva que la que entiende esta app? */
/** Nombre mostrado de un proyecto: el de su documento (el que se edita, si lo hay) o, si no tiene, el del archivo */
const nombreVivo = (p: { nombre: string; archivo: string }, doc: Documento | null | undefined) => (doc ? doc.meta.proyecto?.trim() || p.archivo.replace(/\.md$/i, '') : p.nombre);

export const esMasNuevo = (d: Documento | null | undefined) => !!d && (d.meta.version || 0) > VERSION_MDEXA;
