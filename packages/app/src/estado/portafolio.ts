import { fusionar, parseMD, tr, esArchivoMDexa, type Documento, type Fusion } from '@mdexa/core';
import type { AlmacenPortafolios, EstadoOrigen, Origen, Portafolio, ProyectoLeido } from '../almacenamiento/portafolios';

export const AUTO_REFRESCO_PORTAFOLIO = 15e3;
/** Cada cuántos ciclos del auto-refresco se vuelve a listar cada carpeta (para recoger archivos nuevos) */
const CICLOS_CARPETA = 4;
export const CLAVE_ACTIVO = 'mdexa.portafolio';

const leerLS = (): string => { try { return localStorage.getItem(CLAVE_ACTIVO) || ''; } catch { return ''; } };
const guardarLS = (v: string) => { try { if (v) localStorage.setItem(CLAVE_ACTIVO, v); else localStorage.removeItem(CLAVE_ACTIVO); } catch { /* sin almacenamiento local */ } };

/** Un proyecto leído: `doc` es null (y `error` dice por qué) si el archivo no se pudo interpretar */
export interface ProyectoVista {
  ref: string; origen: string; archivo: string; modificado: number;
  doc: Documento | null; error: string; texto: string;
  /** Nombre para mostrar: el del proyecto o, si no tiene, el del archivo */
  nombre: string;
}
export interface OrigenVista { origen: Origen; estado: EstadoOrigen; proyectos: ProyectoVista[] }

export interface EstadoPortafolios {
  disponible: boolean;
  /** Ya se leyó la lista guardada en este equipo */
  listo: boolean;
  portafolios: Portafolio[];
  activoId: string;
  /** Los orígenes del portafolio activo, con su estado y proyectos */
  origenes: OrigenVista[];
  /** Los proyectos del portafolio activo, sin repetidos */
  proyectos: ProyectoVista[];
  /** Documento combinado para las vistas (sólo lectura) y de dónde viene cada actividad */
  fusion: Fusion;
  /** Clave de fusión (ref) -> nombre mostrado del proyecto */
  nombres: Map<string, string>;
  ultimaLectura: number | null;
  cargando: boolean;
  error: string;
}

/** Identidad barata de cada proyecto leído: si el objeto es el mismo, no cambió nada */
const serie = new WeakMap<object, number>();
let sigSerie = 0;
const idDe = (p: object) => { let n = serie.get(p); if (!n) { n = ++sigSerie; serie.set(p, n); } return n; };

const sinExt = (n: string) => n.replace(/\.md$/i, '');
const fusionVacia = (): Fusion => fusionar([]);

function armarProyecto(p: ProyectoLeido, esCarpeta: boolean, previo?: ProyectoVista): ProyectoVista {
  if (previo && previo.modificado === p.modificado && previo.texto === p.texto) return previo;   // no se vuelve a interpretar
  const base = { ref: p.ref, origen: p.origen, archivo: p.nombre, modificado: p.modificado, texto: p.texto };
  try {
    if (!esCarpeta && !esArchivoMDexa(p.texto)) return { ...base, doc: null, nombre: sinExt(p.nombre), error: tr('No parece un archivo de MDexa.') };
    const doc = parseMD(p.texto);
    return { ...base, doc, nombre: doc.meta.proyecto?.trim() || sinExt(p.nombre), error: '' };
  } catch (e) {
    return { ...base, doc: null, nombre: sinExt(p.nombre), error: tr('No se pudo interpretar: {e}', { e: (e as Error).message }) };
  }
}

/**
 * Portafolio: varios proyectos (.md) a la vez. Store externo (subscribe/getSnapshot).
 * Lee cada origen, interpreta sólo lo que cambió y arma el documento combinado.
 */
export class StorePortafolios {
  private estado: EstadoPortafolios;
  private oyentes = new Set<() => void>();
  private cola: Promise<unknown> = Promise.resolve();
  /** Origen -> vista, de TODOS los portafolios cargados (un origen puede estar en varios) */
  private porOrigen = new Map<string, OrigenVista>();
  private firmaFusion = '';
  private ciclos = 0;

  constructor(private alm: AlmacenPortafolios, private ahora: () => number = () => Date.now()) {
    this.estado = { disponible: alm.disponible(), listo: false, portafolios: [], activoId: '', origenes: [], proyectos: [], fusion: fusionVacia(), nombres: new Map(), ultimaLectura: null, cargando: false, error: '' };
  }

  subscribe = (f: () => void) => { this.oyentes.add(f); return () => { this.oyentes.delete(f); }; };
  getSnapshot = () => this.estado;
  private set(p: Partial<EstadoPortafolios>) { this.estado = { ...this.estado, ...p }; this.oyentes.forEach(f => f()); }
  /** Las operaciones van en fila para que una lectura no pise a otra */
  private enCola<T>(f: () => Promise<T>): Promise<T> {
    const r = this.cola.then(f, f);
    this.cola = r.catch(() => {});
    return r;
  }

  get activo(): Portafolio | undefined { return this.estado.portafolios.find(p => p.id === this.estado.activoId); }

  /* ---------- derivados ---------- */

  /** Orígenes y proyectos (sin repetidos) de un portafolio con lo que ya se leyó; lo que no se leyó sale sin proyectos */
  vistaDe(p: Portafolio | undefined): { origenes: OrigenVista[]; proyectos: ProyectoVista[]; sinLeer: boolean } {
    const origenes = (p?.origenes ?? []).map(o => this.porOrigen.get(o.id) ?? { origen: o, estado: 'ok' as EstadoOrigen, proyectos: [] });
    const vistos = new Set<string>(), proyectos: ProyectoVista[] = [];
    for (const o of origenes) for (const y of o.proyectos) {
      const k = y.archivo + '\0' + y.texto;   // el mismo archivo suelto y dentro de una carpeta se muestra una vez
      if (vistos.has(k)) continue;
      vistos.add(k); proyectos.push(y);
    }
    return { origenes, proyectos, sinLeer: !!p && p.origenes.some(o => !this.porOrigen.has(o.id)) };
  }

  /** Recalcula orígenes visibles, proyectos sin repetidos y el documento combinado (sólo si algo cambió) */
  private derivar(extra: Partial<EstadoPortafolios> = {}) {
    const act = extra.portafolios ? extra.portafolios.find(p => p.id === (extra.activoId ?? this.estado.activoId)) : this.activo;
    const { origenes, proyectos } = this.vistaDe(act);
    const firma = proyectos.map(p => `${p.ref}\0${idDe(p)}`).join('\n');
    let fusion = this.estado.fusion, nombres = this.estado.nombres;
    if (firma !== this.firmaFusion) {
      const validos = proyectos.filter(p => p.doc);
      fusion = fusionar(validos.map(p => ({ clave: p.ref, nombre: p.nombre, doc: p.doc! })), this.estado.fusion);
      nombres = new Map(validos.map(p => [p.ref, p.nombre]));
      this.firmaFusion = firma;
    }
    this.set({ ...extra, origenes, proyectos, fusion, nombres });
  }

  /**
   * Lee los orígenes de los demás portafolios que aún no se han leído (para el selector de proyecto de la cabecera).
   * Sólo usa la misma lectura de siempre, una vez por origen; luego el auto-refresco sigue siendo del portafolio activo.
   */
  cargarTodos() {
    return this.enCola(async () => {
      const pend = this.estado.portafolios.flatMap(p => p.origenes).filter((o, i, l) => !this.porOrigen.has(o.id) && l.findIndex(x => x.id === o.id) === i);
      if (!pend.length) return;
      await Promise.all(pend.map(o => this.leerOrigen(o)));
      this.set({});   // un nuevo snapshot para quien mira
    });
  }

  private async guardarLista(ps: Portafolio[]) {
    try { await this.alm.guardar(ps); } catch (e) { this.set({ error: tr('No se pudo guardar el portafolio: {e}', { e: (e as Error).message }) }); }
  }

  /* ---------- lectura ---------- */

  private async leerOrigen(o: Origen) {
    const previo = this.porOrigen.get(o.id);
    const r = await this.alm.leer(o.id).catch(() => ({ estado: 'falta' as EstadoOrigen, proyectos: [] as ProyectoLeido[] }));
    const ant = new Map((previo?.proyectos ?? []).map(p => [p.ref, p]));
    const proyectos = r.proyectos.map(p => armarProyecto(p, o.tipo === 'carpeta', ant.get(p.ref)));
    // sin permiso o sin alcance no se pierde lo último que se vio: sólo se avisa
    this.porOrigen.set(o.id, { origen: o, estado: r.estado, proyectos: r.estado === 'ok' ? proyectos : (previo?.proyectos ?? []) });
  }

  async iniciar() {
    if (this.estado.listo) return;
    await this.enCola(async () => {
      let ps: Portafolio[] = [];
      try { ps = await this.alm.listar(); } catch { /* sin lista */ }
      const g = leerLS();
      const activoId = ps.some(p => p.id === g) ? g : (ps[0]?.id ?? '');
      this.set({ portafolios: ps, activoId, listo: true });
      await this.leerActivo();
    });
  }

  private async leerActivo() {
    const act = this.activo;
    this.set({ cargando: true });
    try { await Promise.all((act?.origenes ?? []).map(o => this.leerOrigen(o))); }
    finally { this.derivar({ cargando: false, ultimaLectura: this.ahora() }); }
  }

  /** Relee un solo proyecto (tras soltarlo, para no mostrar lo anterior hasta el próximo refresco) */
  actualizarProyecto(ref: string) {
    return this.enCola(async () => {
      const p = await this.alm.releer(ref).catch(() => null);
      if (!p) return;
      let cambio = false;
      for (const [id, v] of this.porOrigen) {
        const i = v.proyectos.findIndex(x => x.ref === ref);
        if (i < 0) continue;
        const nuevo = armarProyecto(p, v.origen.tipo === 'carpeta', v.proyectos[i]);
        if (nuevo !== v.proyectos[i]) { this.porOrigen.set(id, { ...v, proyectos: v.proyectos.map((x, j) => (j === i ? nuevo : x)) }); cambio = true; }
      }
      if (cambio) this.derivar({});
    });
  }

  /** Vuelve a leer todo el portafolio activo (botón Refrescar) */
  refrescar() { return this.enCola(() => this.leerActivo()); }

  /**
   * Auto-refresco: pregunta qué archivos cambiaron (sin leer su contenido) y sólo relee y reinterpreta eso.
   * Un archivo que `modificados` no devuelve no se da por perdido. Cada cierto número de ciclos vuelve a listar
   * las carpetas para recoger archivos nuevos, y reintenta los orígenes que estaban sin permiso o sin alcance.
   */
  refrescarCambios() {
    return this.enCola(async () => {
      const act = this.activo; if (!act || !act.origenes.length) return;
      this.ciclos++;
      const relistar = this.ciclos % CICLOS_CARPETA === 0;
      const refs = act.origenes.flatMap(o => (this.porOrigen.get(o.id)?.estado === 'ok' ? this.porOrigen.get(o.id)!.proyectos.map(p => p.ref) : []));
      let mod: Record<string, number> = {};
      try { mod = refs.length ? await this.alm.modificados(refs) : {}; } catch { /* sin dato: se asume igual */ }
      let cambio = false;
      await Promise.all(act.origenes.map(async o => {
        const v = this.porOrigen.get(o.id);
        const cambiado = !!v && v.estado === 'ok' && v.proyectos.some(p => mod[p.ref] !== undefined && mod[p.ref] !== p.modificado);
        const reintento = !v || v.estado !== 'ok';
        if (cambiado || reintento || (relistar && o.tipo === 'carpeta')) {
          const antes = v?.proyectos, estadoAntes = v?.estado;
          await this.leerOrigen(o);
          const d = this.porOrigen.get(o.id)!;
          if (d.estado !== estadoAntes || d.proyectos.length !== antes?.length || d.proyectos.some((p, i) => p !== antes?.[i])) cambio = true;
        }
      }));
      if (cambio) this.derivar({ ultimaLectura: this.ahora() }); else this.set({ ultimaLectura: this.ahora() });
    });
  }

  /** Auto-refresco cada `ms`; se pausa con la pestaña oculta. Devuelve la función que lo detiene. */
  iniciarAuto(ms = AUTO_REFRESCO_PORTAFOLIO): () => void {
    const id = setInterval(() => { if (typeof document === 'undefined' || !document.hidden) void this.refrescarCambios(); }, ms);
    return () => clearInterval(id);
  }

  /* ---------- portafolios ---------- */

  private async cambiarLista(ps: Portafolio[], activoId = this.estado.activoId) {
    guardarLS(activoId);
    this.derivar({ portafolios: ps, activoId });
    await this.guardarLista(ps);
  }

  /** Crea un portafolio y lo deja activo */
  crear(nombre: string) {
    return this.enCola(async () => {
      const p: Portafolio = { id: `p${this.ahora().toString(36)}${Math.random().toString(36).slice(2, 6)}`, nombre: nombre.trim() || tr('Portafolio'), origenes: [] };
      await this.cambiarLista([...this.estado.portafolios, p], p.id);
      return p;
    });
  }

  renombrar(id: string, nombre: string) {
    return this.enCola(async () => {
      const n = nombre.trim(); if (!n) return;
      await this.cambiarLista(this.estado.portafolios.map(p => (p.id === id ? { ...p, nombre: n } : p)));
    });
  }

  elegir(id: string) {
    return this.enCola(async () => {
      if (!this.estado.portafolios.some(p => p.id === id)) return;
      guardarLS(id); this.derivar({ activoId: id });
      await this.leerActivo();
    });
  }

  /** Elimina el portafolio (no toca los archivos) y olvida los orígenes que ningún otro usa */
  eliminar(id: string) {
    return this.enCola(async () => {
      const p = this.estado.portafolios.find(x => x.id === id); if (!p) return;
      const resto = this.estado.portafolios.filter(x => x.id !== id);
      for (const o of p.origenes) if (!resto.some(x => x.origenes.some(y => y.id === o.id))) { await this.alm.quitarOrigen(o.id).catch(() => {}); this.porOrigen.delete(o.id); }
      const activoId = this.estado.activoId === id ? (resto[0]?.id ?? '') : this.estado.activoId;
      await this.cambiarLista(resto, activoId);
      await this.leerActivo();
    });
  }

  /** Agrega orígenes al portafolio activo (lo crea si no hay ninguno) y los lee */
  private async sumar(nuevos: Origen[]) {
    const act = this.activo ?? { id: `p${this.ahora().toString(36)}`, nombre: tr('Mi portafolio'), origenes: [] as Origen[] };
    const ya = new Set(act.origenes.map(o => o.id)), alta = nuevos.filter(o => !ya.has(o.id));
    const actualizado: Portafolio = { ...act, origenes: [...act.origenes, ...alta] };
    const ps = this.estado.portafolios;
    await this.cambiarLista(ps.some(p => p.id === actualizado.id) ? ps.map(p => (p.id === actualizado.id ? actualizado : p)) : [...ps, actualizado], actualizado.id);
    this.set({ cargando: true });
    try { await Promise.all(alta.map(o => this.leerOrigen(o))); } finally { this.derivar({ cargando: false, ultimaLectura: this.ahora() }); }
  }

  /** Diálogo para elegir archivos; en el navegador debe llamarse directo desde un clic */
  async agregarArchivos() {
    const r = await this.alm.agregarArchivos().catch(() => null);
    if (!r) return 0;
    await this.enCola(() => this.sumar(r));
    return r.length;
  }

  async agregarCarpeta() {
    const r = await this.alm.agregarCarpeta().catch(() => null);
    if (!r) return false;
    await this.enCola(() => this.sumar([r]));
    return true;
  }

  /** Quita un origen del portafolio activo (si venía de una carpeta, salen todos sus proyectos) */
  quitarOrigen(origenId: string) {
    return this.enCola(async () => {
      const act = this.activo; if (!act) return;
      const ps = this.estado.portafolios.map(p => (p.id === act.id ? { ...p, origenes: p.origenes.filter(o => o.id !== origenId) } : p));
      if (!ps.some(p => p.origenes.some(o => o.id === origenId))) { await this.alm.quitarOrigen(origenId).catch(() => {}); this.porOrigen.delete(origenId); }
      await this.cambiarLista(ps);
    });
  }

  /** Reconfirmar permiso de un origen (en el navegador, desde un clic) y volver a leerlo */
  async reconfirmar(origenId: string) {
    const ok = await this.alm.pedirPermiso(origenId).catch(() => false);
    const o = this.activo?.origenes.find(x => x.id === origenId);
    if (o) await this.enCola(async () => { await this.leerOrigen(o); this.derivar({ ultimaLectura: this.ahora() }); });
    return ok;
  }
}
