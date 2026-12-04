import { fusionar, parseMD, toMD, tr, esArchivoMDexa, colorValido, sinColoresDeOrigen, exportarPortafolio, nombreArchivoPortafolio, nombrePortafolioUnico, nombreMdProyecto, renombrarOrigenColores, conArchivado, dividirArchivados, esArchivado, sinArchivadosDeOrigen, renombrarOrigenArchivados, leerDefinicion, serializarDefinicion, fusionarDefinicion, repartirPorCarpeta, nombreArchivoDefinicion, claveOrigen, coloresEfectivos, type DefinicionPortafolio, type OrigenDef, type Documento, type Fusion, type PortafolioCompartido } from '@mdexa/core';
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

/** Cómo va el vínculo de un portafolio compartido con su definición (sólo este equipo) */
export interface InfoCompartido {
  /** 'ok': leída; 'falta': no se encuentra; 'permiso': hay que reconfirmar; 'invalido': el archivo está dañado o es de una versión más nueva (se sigue viendo lo último bueno) */
  estado: 'ok' | 'falta' | 'permiso' | 'invalido';
  /** No hay permiso de escritura en la carpeta: se ve, pero no se puede cambiar la definición */
  soloLectura: boolean;
  aviso: string;
}
export type ResultadoCompartido = { ok: boolean; aviso?: string; conflictos?: string[] };
export type ResultadoPublicar = { ok: true; archivo: string; fuera: string[] } | { ok: false; cancelado?: boolean; aviso?: string; fuera?: string[]; carpeta?: CarpetaElegida };
export type CarpetaElegida = { dir: string; nombre: string; definiciones: string[] };

export interface EstadoPortafolios {
  /** Estado de la definición de cada portafolio compartido ya revisado (por id de portafolio) */
  compartidos: Record<string, InfoCompartido>;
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
  /** Proyectos archivados del portafolio activo (fuera de `proyectos`, `fusion` y `nombres` salvo que `verArchivados` esté activo) */
  archivados: ProyectoVista[];
  /** Interruptor «Mostrar archivados»: los mezcla con los demás (por ejemplo para un reporte). Sólo se recuerda en este equipo. */
  verArchivados: boolean;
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
const CLAVE_VER_ARCHIVADOS = 'mdexa.portafolioVerArchivados';
const leerVer = (): boolean => { try { return localStorage.getItem(CLAVE_VER_ARCHIVADOS) === '1'; } catch { return false; } };
const fusionVacia = (): Fusion => fusionar([]);

/** Orígenes de un portafolio compartido que aún no se encuentran en esta computadora: llevan este prefijo y se leen como «falta» hasta que aparezcan */
const PREFIJO_FALTA = 'cf:';
const esFalta = (o: Origen) => o.id.startsWith(PREFIJO_FALTA);
/** Ref de un proyecto: el id del origen (archivo suelto) o `id/archivo` (dentro de una carpeta) */
const refDe = (o: Origen, archivo: string) => (o.tipo === 'archivo' ? o.id : `${o.id}/${archivo}`);
/** Colores por ref -> por nombre de archivo, para los de un origen (el formato de la definición) */
function coloresDeOrigen(o: Origen, mapa?: Readonly<Record<string, number>>): Record<string, number> | undefined {
  const r: Record<string, number> = {};
  for (const [ref, c] of Object.entries(mapa ?? {})) {
    if (o.tipo === 'archivo') { if (ref === o.id) r[o.nombre] = c; }
    else if (ref.startsWith(o.id + '/')) r[ref.slice(o.id.length + 1)] = c;
  }
  return Object.keys(r).length ? r : undefined;
}
/** La definición que corresponde a un portafolio compartido tal como está en este equipo (sólo orígenes con ruta relativa) */
function definicionDe(p: Portafolio, colores: Readonly<Record<string, number>> | undefined = p.coloresEquipo): DefinicionPortafolio {
  return {
    nombre: p.nombre, revision: p.compartido?.revision ?? 0,
    origenes: p.origenes.filter(o => o.rutaRel).map((o): OrigenDef => { const c = coloresDeOrigen(o, colores); return { tipo: o.tipo, nombre: o.nombre, ruta: o.rutaRel!, ...(c ? { colores: c } : {}) }; }),
  };
}
const mismaDefinicion = (a: DefinicionPortafolio, b: DefinicionPortafolio) => JSON.stringify([a.nombre, a.origenes]) === JSON.stringify([b.nombre, b.origenes]);
const sinVacios = (p: Portafolio): Portafolio => { const q = { ...p }; for (const k of ['colores', 'archivados', 'coloresEquipo', 'compartido'] as const) if (q[k] === undefined) delete q[k]; return q; };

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
    this.estado = { compartidos: {}, disponible: alm.disponible(), listo: false, portafolios: [], activoId: '', origenes: [], proyectos: [], archivados: [], verArchivados: leerVer(), fusion: fusionVacia(), nombres: new Map(), ultimaLectura: null, cargando: false, error: '' };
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

  /** ¿El almacén sabe las rutas de los orígenes? (sólo escritorio: permite ofrecerlas al exportar) */
  get puedeRutas(): boolean { return !!this.alm.pistas; }

  get activo(): Portafolio | undefined { return this.estado.portafolios.find(p => p.id === this.estado.activoId); }

  /* ---------- derivados ---------- */

  /** Orígenes y proyectos (sin repetidos) de un portafolio con lo que ya se leyó; lo que no se leyó sale sin proyectos */
  vistaDe(p: Portafolio | undefined): { origenes: OrigenVista[]; proyectos: ProyectoVista[]; archivados: ProyectoVista[]; sinLeer: boolean } {
    const origenes = (p?.origenes ?? []).map(o => this.porOrigen.get(o.id) ?? { origen: o, estado: 'ok' as EstadoOrigen, proyectos: [] });
    const vistos = new Set<string>(), proyectos: ProyectoVista[] = [];
    for (const o of origenes) for (const y of o.proyectos) {
      const k = y.archivo + '\0' + y.texto;   // el mismo archivo suelto y dentro de una carpeta se muestra una vez
      if (vistos.has(k)) continue;
      vistos.add(k); proyectos.push(y);
    }
    // lo archivado sale de `proyectos` (y con ello del Resumen, las vistas, las alertas, los reportes y el selector) salvo que se pida verlo
    const { visibles, archivados } = dividirArchivados(proyectos, p?.archivados);
    return { origenes, proyectos: this.estado.verArchivados ? proyectos : visibles, archivados, sinLeer: !!p && p.origenes.some(o => !this.porOrigen.has(o.id)) };
  }

  /** Recalcula orígenes visibles, proyectos sin repetidos y el documento combinado (sólo si algo cambió) */
  private derivar(extra: Partial<EstadoPortafolios> = {}) {
    const act = extra.portafolios ? extra.portafolios.find(p => p.id === (extra.activoId ?? this.estado.activoId)) : this.activo;
    const { origenes, proyectos, archivados } = this.vistaDe(act);
    const firma = proyectos.map(p => `${p.ref}\0${idDe(p)}`).join('\n');
    let fusion = this.estado.fusion, nombres = this.estado.nombres;
    if (firma !== this.firmaFusion) {
      const validos = proyectos.filter(p => p.doc);
      fusion = fusionar(validos.map(p => ({ clave: p.ref, nombre: p.nombre, doc: p.doc! })), this.estado.fusion);
      nombres = new Map(validos.map(p => [p.ref, p.nombre]));
      this.firmaFusion = firma;
    }
    this.set({ ...extra, origenes, proyectos, archivados, fusion, nombres });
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
    if (o.porReconectar) { this.porOrigen.set(o.id, { origen: o, estado: 'reconectar', proyectos: [] }); return; }   // importado: aún no se eligió aquí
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
    this.set({ cargando: true });
    try {
      if (this.activo?.compartido) await this.sincronizarCompartido(this.activo.id);
      const act = this.activo; await Promise.all((act?.origenes ?? []).map(o => this.leerOrigen(o))); }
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
      if (this.activo?.compartido) await this.sincronizarCompartido(this.activo.id);   // la definición viva: altas, bajas, nombre, orden y colores del equipo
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

  renombrar(id: string, nombre: string): Promise<ResultadoCompartido | void> {
    return this.enCola(async () => {
      const n = nombre.trim(); if (!n) return;
      if (this.estado.portafolios.find(p => p.id === id)?.compartido) return this.editarCompartido(id, d => ({ ...d, nombre: n }));   // el nombre es de todos: va en la definición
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
      for (const o of p.origenes) if (!this.enUso(o.id, resto)) { this.porOrigen.delete(o.id); if (!esFalta(o)) await this.alm.quitarOrigen(o.id).catch(() => {}); }
      if (p.compartido && !this.enUso(p.compartido.dir, resto)) await this.alm.quitarOrigen(p.compartido.dir).catch(() => {});
      if (this.estado.compartidos[id]) { const { [id]: _q, ...otros } = this.estado.compartidos; this.set({ compartidos: otros }); }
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
    await this.enCola(() => (this.activo?.compartido ? this.sumarCompartido(r) : this.sumar(r)));
    return r.length;
  }

  async agregarCarpeta() {
    const r = await this.alm.agregarCarpeta().catch(() => null);
    if (!r) return false;
    await this.enCola(() => (this.activo?.compartido ? this.sumarCompartido([r]) : this.sumar([r])));
    return true;
  }

  /** Elige el color de un proyecto del portafolio activo (`null`: vuelve al automático). Se guarda sólo en este equipo, con la lista de portafolios. */
  colorear(ref: string, color: number | null) {
    return this.enCola(async () => {
      const act = this.activo; if (!act || (color !== null && !colorValido(color))) return;
      const colores = { ...(act.colores ?? {}) };
      if (color === null) delete colores[ref]; else colores[ref] = color;
      const nuevo: Portafolio = { ...act, colores: Object.keys(colores).length ? colores : undefined };
      if (!nuevo.colores) delete nuevo.colores;
      await this.cambiarLista(this.estado.portafolios.map(p => (p.id === act.id ? nuevo : p)));
    });
  }

  /** ¿Ese proyecto está archivado en el portafolio activo? */
  esArchivado(ref: string): boolean { return esArchivado(this.activo?.archivados, ref); }

  /** Archiva (`true`) o desarchiva un proyecto del portafolio activo. Sólo cambia este equipo: no toca el .md ni quita el origen. */
  archivar(ref: string, si: boolean) {
    return this.enCola(async () => {
      const act = this.activo; if (!act) return;
      const nuevo: Portafolio = { ...act, archivados: conArchivado(act.archivados, ref, si) };
      if (!nuevo.archivados) delete nuevo.archivados;
      await this.cambiarLista(this.estado.portafolios.map(p => (p.id === act.id ? nuevo : p)));
    });
  }

  /** Interruptor «Mostrar archivados» */
  mostrarArchivados(si: boolean) {
    try { localStorage.setItem(CLAVE_VER_ARCHIVADOS, si ? '1' : '0'); } catch { /* sin almacenamiento local */ }
    this.estado = { ...this.estado, verArchivados: si };
    this.derivar({});
  }

  /** Quita un origen del portafolio activo (si venía de una carpeta, salen todos sus proyectos) */
  quitarOrigen(origenId: string): Promise<ResultadoCompartido | void> {
    return this.enCola(async () => {
      const act = this.activo; if (!act) return;
      const quita = act.origenes.find(o => o.id === origenId);
      if (act.compartido && quita?.rutaRel) return this.editarCompartido(act.id, d => ({ ...d, origenes: d.origenes.filter(x => !(x.tipo === quita.tipo && x.ruta === quita.rutaRel)) }));   // se quita para todo el equipo
      const ps = this.estado.portafolios.map(p => {
        if (p.id !== act.id) return p;
        const q: Portafolio = { ...p, origenes: p.origenes.filter(o => o.id !== origenId), colores: sinColoresDeOrigen(p.colores, origenId), archivados: sinArchivadosDeOrigen(p.archivados, origenId) };
        if (!q.colores) delete q.colores;
        if (!q.archivados) delete q.archivados;
        return q;
      });
      if (!ps.some(p => p.origenes.some(o => o.id === origenId))) { await this.alm.quitarOrigen(origenId).catch(() => {}); this.porOrigen.delete(origenId); }
      await this.cambiarLista(ps);
    });
  }

  /* ---------- compartir, importar y crear ---------- */

  /**
   * Arma el archivo para compartir el portafolio activo. `conRutas` (sólo escritorio, decisión de la persona) añade como
   * pista la ruta completa de cada origen; en el navegador no hay rutas y nunca se incluyen.
   */
  async exportar(conRutas: boolean): Promise<{ texto: string; archivo: string } | null> {
    const act = this.activo; if (!act) return null;
    const pistas: Record<string, string> = {};
    if (conRutas) {
      for (const o of act.origenes) if (o.porReconectar && o.pista) pistas[o.id] = o.pista;
      const ids = act.origenes.filter(o => !o.porReconectar).map(o => o.id);
      if (this.alm.pistas && ids.length) Object.assign(pistas, await this.alm.pistas(ids).catch(() => ({})));
    }
    return { texto: exportarPortafolio({ nombre: act.nombre, origenes: act.origenes, colores: act.colores, archivados: act.archivados }, pistas, new Date(this.ahora())), archivo: nombreArchivoPortafolio(act.nombre) };
  }

  /**
   * Importa un portafolio ya validado (`leerPortafolioCompartido`). Sus orígenes quedan «por reconectar»: hay que elegir en esta
   * computadora el archivo o la carpeta de cada uno. Crea uno nuevo (con nombre único) o, si se pide, reemplaza uno existente
   * (nunca sin que la persona lo haya elegido). Los colores viajan con el archivo.
   */
  importar(c: PortafolioCompartido, modo: { tipo: 'nuevo'; nombre: string } | { tipo: 'reemplazar'; id: string }): Promise<Portafolio | null> {
    return this.enCola(async () => {
      const aleatorio = () => Math.random().toString(36).slice(2, 8);
      const origenes: Origen[] = [], colores: Record<string, number> = {}, archivados: string[] = [];
      for (const o of c.origenes) {
        const id = `imp-${this.ahora().toString(36)}-${aleatorio()}`;
        origenes.push({ id, tipo: o.tipo, nombre: o.nombre, porReconectar: true, ...(o.pista ? { pista: o.pista } : {}) });
        for (const [archivo, color] of Object.entries(o.colores ?? {})) if (colorValido(color)) colores[o.tipo === 'archivo' ? id : `${id}/${archivo}`] = color;
        for (const archivo of o.archivados ?? []) archivados.push(o.tipo === 'archivo' ? id : `${id}/${archivo}`);
      }
      const ps = this.estado.portafolios;
      let nuevo: Portafolio, lista: Portafolio[];
      if (modo.tipo === 'reemplazar') {
        const viejo = ps.find(p => p.id === modo.id); if (!viejo) return null;
        const resto = ps.filter(p => p.id !== viejo.id);
        for (const o of viejo.origenes) if (!this.enUso(o.id, resto)) { this.porOrigen.delete(o.id); if (!esFalta(o)) await this.alm.quitarOrigen(o.id).catch(() => {}); }
        nuevo = { ...viejo, origenes, colores: undefined, archivados: undefined, coloresEquipo: undefined, compartido: undefined };   // reemplazar suelta el vínculo compartido
        if (this.estado.compartidos[viejo.id]) { const { [viejo.id]: _q, ...otros } = this.estado.compartidos; this.set({ compartidos: otros }); }
        lista = ps.map(p => (p.id === viejo.id ? nuevo : p));
      } else {
        nuevo = { id: `p${this.ahora().toString(36)}${aleatorio().slice(0, 4)}`, nombre: nombrePortafolioUnico(modo.nombre.trim() || c.nombre, ps.map(p => p.nombre)), origenes };
        lista = [...ps, nuevo];
      }
      if (Object.keys(colores).length) nuevo.colores = colores; else delete nuevo.colores;
      if (!nuevo.compartido) { delete nuevo.compartido; delete nuevo.coloresEquipo; }
      if (archivados.length) nuevo.archivados = archivados; else delete nuevo.archivados;
      await this.cambiarLista(lista, nuevo.id);
      await this.leerActivo();
      return nuevo;
    });
  }

  /**
   * Elige en ESTA computadora el archivo o la carpeta que corresponde a un origen importado (desde un clic). Si coincide el nombre,
   * el origen deja de estar pendiente conservando sus colores. Devuelve `aviso` si no coincide o no se pudo.
   */
  async reconectar(origenId: string): Promise<{ ok: boolean; aviso?: string }> {
    const pendiente = this.estado.portafolios.flatMap(p => p.origenes).find(o => o.id === origenId && o.porReconectar);
    if (!pendiente) return { ok: false };
    if (!this.alm.reconectar) return { ok: false, aviso: tr('Este navegador no puede elegir archivos del equipo; usa Chrome o Edge.') };
    let r;
    try { r = await this.alm.reconectar({ tipo: pendiente.tipo, nombre: pendiente.nombre, ...(pendiente.pista ? { pista: pendiente.pista } : {}) }); }
    catch (e) { return { ok: false, aviso: (e as Error).message }; }
    if (!r) return { ok: false };
    if (!r.origen) return { ok: false, aviso: r.aviso };
    const real = r.origen;
    await this.enCola(async () => {
      const ps = this.estado.portafolios.map(p => {
        if (!p.origenes.some(o => o.id === origenId)) return p;
        const vistos = new Set<string>(), origenes: Origen[] = [];
        for (const o of p.origenes) {
          const x: Origen = o.id === origenId ? { id: real.id, tipo: real.tipo, nombre: real.nombre } : o;
          if (vistos.has(x.id)) continue;   // ya estaba ese mismo archivo o carpeta
          vistos.add(x.id); origenes.push(x);
        }
        const q: Portafolio = { ...p, origenes, colores: renombrarOrigenColores(p.colores, origenId, real.id), archivados: renombrarOrigenArchivados(p.archivados, origenId, real.id) };
        if (!q.colores) delete q.colores;
        if (!q.archivados) delete q.archivados;
        return q;
      });
      this.porOrigen.delete(origenId);
      await this.cambiarLista(ps);
      const o = this.activo?.origenes.find(x => x.id === real.id);
      if (o) { this.set({ cargando: true }); try { await this.leerOrigen(o); } finally { this.derivar({ cargando: false, ultimaLectura: this.ahora() }); } }
    });
    return { ok: true };
  }

  /**
   * Crea un proyecto nuevo (un .md que no existía) y lo suma al portafolio: si se crea dentro de la carpeta de un origen, ese origen
   * lo detecta; si no, queda como origen archivo. El archivo queda libre (sin candado). Nunca pisa uno existente.
   */
  async crearProyecto(doc: Documento, carpeta: string | null): Promise<{ ok: boolean; cancelado?: boolean; aviso?: string; ref?: string; archivo?: string }> {
    if (!this.alm.crearProyecto) return { ok: false, aviso: tr('Este navegador no puede crear archivos; usa Chrome o Edge.') };
    const nombre = nombreMdProyecto(doc.meta.proyecto || '');
    const existe = (archivo: string) => tr('Ya existe un archivo «{a}» ahí; no se tocó. Cambia el nombre del proyecto o elige otro lugar.', { a: archivo });
    if (carpeta && this.porOrigen.get(carpeta)?.proyectos.some(p => p.archivo.toLowerCase() === nombre.toLowerCase())) return { ok: false, aviso: existe(nombre) };
    let r;
    try { r = await this.alm.crearProyecto({ nombre, texto: toMD({ ...doc, candado: null }), carpeta }); }
    catch (e) { return { ok: false, aviso: tr('No se pudo crear el proyecto: {e}', { e: (e as Error).message }) }; }
    if (!r) return { ok: false, cancelado: true };
    if (r.existe) return { ok: false, aviso: existe(r.nombre ?? nombre) };
    const archivo = r.nombre ?? nombre;
    if (r.origen) { const o = r.origen; await this.enCola(() => this.sumar([o])); return { ok: true, ref: o.id, archivo }; }
    await this.enCola(async () => {
      const o = this.activo?.origenes.find(x => x.id === carpeta);
      if (o) { await this.leerOrigen(o); this.derivar({ ultimaLectura: this.ahora() }); }
    });
    return { ok: true, ref: `${carpeta}/${archivo}`, archivo };
  }

  /** Reconfirmar permiso de un origen (en el navegador, desde un clic) y volver a leerlo */
  async reconfirmar(origenId: string) {
    const ok = await this.alm.pedirPermiso(origenId).catch(() => false);
    const o = this.activo?.origenes.find(x => x.id === origenId);
    if (o) await this.enCola(async () => { await this.leerOrigen(o); this.derivar({ ultimaLectura: this.ahora() }); });
    return ok;
  }

  /* ---------- portafolio compartido (definición viva en la carpeta del equipo) ---------- */

  /** ¿Este equipo puede publicar y abrir portafolios compartidos? */
  private get comp() { return this.alm.compartido; }
  get puedeCompartir(): boolean { return !!this.alm.compartido; }
  private avisoPendiente = '';
  /** El aviso (si lo hubo) de la última operación que no devuelve resultado; se entrega una sola vez */
  tomarAviso(): string { const a = this.avisoPendiente; this.avisoPendiente = ''; return a; }

  private setInfo(id: string, i: Partial<InfoCompartido>) {
    const a = this.estado.compartidos[id] ?? { estado: 'ok' as const, soloLectura: false, aviso: '' };
    const n = { ...a, ...i };
    if (n.estado === a.estado && n.soloLectura === a.soloLectura && n.aviso === a.aviso && this.estado.compartidos[id]) return;
    this.set({ compartidos: { ...this.estado.compartidos, [id]: n } });
  }

  /** ¿Otro portafolio (o éste) sigue usando ese origen o esa carpeta compartida? */
  private enUso(id: string, ps: Portafolio[] = this.estado.portafolios) { return ps.some(p => p.compartido?.dir === id || p.origenes.some(o => o.id === id)); }

  /** Aplica a este equipo lo que dice la definición: altas, bajas, nombre, orden y colores del equipo. No toca lo propio (colores, archivados, orígenes locales). Va dentro de la cola. */
  private async aplicarDefinicion(id: string, def: DefinicionPortafolio, lec: { hash?: string; modificado?: number }) {
    const p = this.estado.portafolios.find(x => x.id === id), v = p?.compartido, comp = this.comp;
    if (!p || !v || !comp) return;
    const local = new Map(p.origenes.filter(o => o.rutaRel && !esFalta(o)).map(o => [claveOrigen({ tipo: o.tipo, ruta: o.rutaRel! }), o]));
    const origenes: Origen[] = [], renombres: [string, string][] = [];
    for (const d of def.origenes) {
      const k = claveOrigen(d);
      let o = local.get(k);
      if (!o) {
        const r = await comp.resolver(v.dir, d.tipo, d.ruta).catch(() => null);
        const nuevo: Origen = r ? { ...r, rutaRel: d.ruta } : { id: `${PREFIJO_FALTA}${id}:${k}`, tipo: d.tipo, nombre: d.nombre, rutaRel: d.ruta };
        const previo = p.origenes.find(x => esFalta(x) && x.rutaRel === d.ruta && x.tipo === d.tipo);
        if (previo && previo.id !== nuevo.id) renombres.push([previo.id, nuevo.id]);
        o = nuevo;
      }
      const fijo = o;
      if (!origenes.some(x => x.id === fijo.id)) origenes.push(fijo);
    }
    const propios = p.origenes.filter(o => !o.rutaRel);
    const quitados = p.origenes.filter(o => o.rutaRel && !origenes.some(x => x.id === o.id) && !renombres.some(r => r[0] === o.id));
    let colores = p.colores, archivados = p.archivados;
    for (const [a, b] of renombres) { colores = renombrarOrigenColores(colores, a, b); archivados = renombrarOrigenArchivados(archivados, a, b); }
    for (const o of quitados) { colores = sinColoresDeOrigen(colores, o.id); archivados = sinArchivadosDeOrigen(archivados, o.id); }
    const coloresEquipo: Record<string, number> = {};
    for (const d of def.origenes) {
      const o = origenes.find(x => x.rutaRel === d.ruta && x.tipo === d.tipo); if (!o) continue;
      for (const [a, c] of Object.entries(d.colores ?? {})) if (colorValido(c)) coloresEquipo[refDe(o, a)] = c;
    }
    const nuevo = sinVacios({ ...p, nombre: def.nombre, origenes: [...origenes, ...propios], colores, archivados, coloresEquipo: Object.keys(coloresEquipo).length ? coloresEquipo : undefined,
      compartido: { ...v, hash: lec.hash ?? v.hash, modificado: lec.modificado ?? v.modificado, revision: def.revision, base: def } });
    const ps = this.estado.portafolios.map(x => (x.id === id ? nuevo : x));
    for (const o of [...quitados, ...renombres.map(r => p.origenes.find(x => x.id === r[0]))]) if (o && !this.enUso(o.id, ps)) { this.porOrigen.delete(o.id); if (!esFalta(o)) await this.alm.quitarOrigen(o.id).catch(() => {}); }
    await this.cambiarLista(ps);
    const nuevos = origenes.filter(o => !this.porOrigen.has(o.id) && this.estado.activoId === id);
    if (nuevos.length) { this.set({ cargando: true }); try { await Promise.all(nuevos.map(o => this.leerOrigen(o))); } finally { this.derivar({ cargando: false, ultimaLectura: this.ahora() }); } }
  }

  /**
   * Revisa la definición compartida de un portafolio: si cambió (otra persona agregó, quitó, renombró…) la vuelve a aplicar; si falta, si no hay
   * permiso o si está dañada, lo avisa sin tocar lo último bueno; reintenta los orígenes que aún no se encontraban. Va dentro de la cola.
   */
  private async sincronizarCompartido(id: string, forzar = false) {
    const p = this.estado.portafolios.find(x => x.id === id), v = p?.compartido; if (!p || !v) return;
    const comp = this.comp;
    if (!comp) { this.setInfo(id, { estado: 'falta', aviso: tr('Este equipo no puede abrir portafolios compartidos.') }); return; }
    const mod = await comp.sondear(v.dir, v.archivo).catch(() => null);
    const info = this.estado.compartidos[id];
    if (forzar || mod === null || mod !== v.modificado || !info || info.estado !== 'ok') {
      const L = await comp.leerDefinicion(v.dir, v.archivo).catch(() => ({ estado: 'falta' as const }));
      if (L.estado === 'falta') this.setInfo(id, { estado: 'falta', aviso: tr('No se encuentra la definición «{a}» del portafolio compartido (se conserva lo último que se vio).', { a: v.archivo }) });
      else if (L.estado === 'permiso') this.setInfo(id, { estado: 'permiso', aviso: tr('Falta confirmar el acceso a la carpeta compartida.') });
      else if (forzar || L.hash !== v.hash) {
        const r = leerDefinicion(L.texto ?? '');
        if (!r.ok) this.setInfo(id, { estado: 'invalido', aviso: r.error });
        else { this.setInfo(id, { estado: 'ok', aviso: '' }); await this.aplicarDefinicion(id, r.definicion, L); }
      } else {
        this.setInfo(id, { estado: 'ok', aviso: '' });
        if (L.modificado !== undefined && L.modificado !== v.modificado) await this.cambiarLista(this.estado.portafolios.map(x => (x.id === id ? { ...x, compartido: { ...v, modificado: L.modificado } } : x)));
      }
    }
    const act = this.estado.portafolios.find(x => x.id === id);
    if (act?.compartido?.base && act.origenes.some(esFalta) && this.estado.compartidos[id]?.estado === 'ok') await this.aplicarDefinicion(id, act.compartido.base, {});
    this.setInfo(id, { soloLectura: !(await comp.puedeEscribir(v.dir, v.archivo, false).catch(() => false)) });
  }

  /**
   * Escribe un cambio en la definición compartida con concurrencia optimista: lee la definición, une (por nombre de origen) lo que otra persona
   * haya cambiado con lo mío y la escribe sólo si nadie la cambió mientras tanto; si cambió, relee y reintenta. Un cambio contradictorio avisa
   * (queda lo que ya estaba) y nada se pierde en silencio. Al terminar aplica el resultado a este equipo. Va dentro de la cola.
   */
  private async editarCompartido(id: string, cambio: (d: DefinicionPortafolio) => DefinicionPortafolio): Promise<ResultadoCompartido> {
    const p = this.estado.portafolios.find(x => x.id === id), v = p?.compartido, comp = this.comp;
    if (!p || !v || !comp) return { ok: false };
    if (!(await comp.puedeEscribir(v.dir, v.archivo, true).catch(() => false))) {
      this.setInfo(id, { soloLectura: true });
      return { ok: false, aviso: tr('No tienes permiso para escribir en la carpeta compartida: el portafolio se ve, pero no se puede cambiar.') };
    }
    const mia = cambio(definicionDe(p));
    for (let intento = 0; intento < 4; intento++) {
      const L = await comp.leerDefinicion(v.dir, v.archivo);
      if (L.estado !== 'ok' || L.texto === undefined || !L.hash) return { ok: false, aviso: L.estado === 'permiso' ? tr('Falta confirmar el acceso a la carpeta compartida.') : tr('No se encuentra la definición «{a}» del portafolio compartido (se conserva lo último que se vio).', { a: v.archivo }) };
      const r = leerDefinicion(L.texto);
      if (!r.ok) { this.setInfo(id, { estado: 'invalido', aviso: r.error }); return { ok: false, aviso: r.error }; }
      const f = fusionarDefinicion(v.base ?? null, r.definicion, mia);
      if (mismaDefinicion(f.definicion, r.definicion)) { await this.aplicarDefinicion(id, r.definicion, L); return { ok: true, conflictos: f.conflictos }; }   // ya estaba así
      const W = await comp.escribirDefinicion(v.dir, v.archivo, serializarDefinicion(f.definicion, new Date(this.ahora())), L.hash);
      if (W.ok) { this.setInfo(id, { estado: 'ok', aviso: '' }); await this.aplicarDefinicion(id, f.definicion, W); return { ok: true, conflictos: f.conflictos }; }
      if (W.motivo === 'cambio') continue;   // otra persona escribió entre mi lectura y mi escritura: releo y vuelvo a unir
      if (W.motivo === 'permiso') { this.setInfo(id, { soloLectura: true }); return { ok: false, aviso: tr('No tienes permiso para escribir en la carpeta compartida: el portafolio se ve, pero no se puede cambiar.') }; }
      return { ok: false, aviso: W.aviso || tr('No se pudo escribir la definición compartida.') };
    }
    return { ok: false, aviso: tr('Otra persona está cambiando el portafolio compartido ahora mismo: intenta de nuevo en unos segundos.') };
  }

  /**
   * Publica el portafolio activo en una carpeta compartida: escribe `<nombre>.mdexa-portafolio.json` con los orígenes como rutas RELATIVAS a esa carpeta
   * (nunca absolutas ni con `..`) y los colores que hoy tiene como sugeridos del equipo. Los orígenes que quedan fuera de la carpeta no se pueden compartir:
   * se devuelven en `fuera` junto con la carpeta elegida, para que la persona elija otra o los deje fuera (`dejarFuera`) y siga con `carpeta`.
   * Desde un clic. Nunca pisa una definición que ya exista.
   */
  async publicar(opc: { carpeta?: CarpetaElegida; dejarFuera?: boolean } = {}): Promise<ResultadoPublicar> {
    const comp = this.comp, act = this.activo;
    if (!comp) return { ok: false, aviso: tr('Este equipo no puede publicar portafolios compartidos; usa Chrome, Edge o la app de escritorio.') };
    if (!act) return { ok: false, aviso: tr('Primero crea un portafolio.') };
    if (act.compartido) return { ok: false, aviso: tr('Este portafolio ya es compartido.') };
    const c = opc.carpeta ?? await comp.elegirCarpeta().catch(() => null);
    if (!c) return { ok: false, cancelado: true };
    const rutas = await Promise.all(act.origenes.map(o => (o.porReconectar ? Promise.resolve(null) : comp.rutaRelativa(c.dir, o.id).catch(() => null))));
    const { dentro, fuera } = repartirPorCarpeta(act.origenes, rutas);
    if (fuera.length && !opc.dejarFuera) return { ok: false, fuera: fuera.map(o => o.nombre), carpeta: c };
    if (!dentro.length) return { ok: false, aviso: tr('Ningún proyecto del portafolio está dentro de esa carpeta: elige la carpeta que contiene a los proyectos.'), fuera: fuera.map(o => o.nombre), carpeta: c };
    const archivo = nombreArchivoDefinicion(act.nombre);
    if (c.definiciones.some(x => x.toLowerCase() === archivo.toLowerCase())) return { ok: false, aviso: tr('Ya hay un portafolio compartido «{a}» en esa carpeta: ábrelo con «Abrir portafolio compartido» o cambia el nombre de este portafolio.', { a: archivo }) };
    if (!(await comp.puedeEscribir(c.dir, null, true).catch(() => false))) return { ok: false, aviso: tr('No tienes permiso para escribir en esa carpeta.') };
    const def: DefinicionPortafolio = { nombre: act.nombre, revision: 1, origenes: dentro.map(({ origen, ruta }) => { const cs = coloresDeOrigen(origen, act.colores); return { tipo: origen.tipo, nombre: origen.nombre, ruta, ...(cs ? { colores: cs } : {}) }; }) };
    const W = await comp.escribirDefinicion(c.dir, archivo, serializarDefinicion(def, new Date(this.ahora())), null);
    if (!W.ok) return { ok: false, aviso: W.motivo === 'existe' ? tr('Ya hay un portafolio compartido «{a}» en esa carpeta: ábrelo con «Abrir portafolio compartido» o cambia el nombre de este portafolio.', { a: archivo }) : W.motivo === 'permiso' ? tr('No tienes permiso para escribir en esa carpeta.') : (W.aviso || tr('No se pudo escribir la definición compartida.')) };
    await this.enCola(async () => {
      const cur = this.estado.portafolios.find(x => x.id === act.id)!;
      const rel = new Map(dentro.map(d => [d.origen.id, d.ruta]));
      const colEq: Record<string, number> = {};
      for (const o of cur.origenes) if (rel.has(o.id)) for (const [ref, col] of Object.entries(cur.colores ?? {})) if (ref === o.id || ref.startsWith(o.id + '/')) colEq[ref] = col;
      const nuevo = sinVacios({ ...cur, origenes: cur.origenes.map(o => (rel.has(o.id) ? { ...o, rutaRel: rel.get(o.id)! } : o)), coloresEquipo: Object.keys(colEq).length ? colEq : undefined,
        compartido: { dir: c.dir, archivo, hash: W.hash, modificado: W.modificado, revision: 1, base: def } });
      await this.cambiarLista(this.estado.portafolios.map(x => (x.id === cur.id ? nuevo : x)));
      this.setInfo(cur.id, { estado: 'ok', aviso: '', soloLectura: false });
    });
    return { ok: true, archivo, fuera: fuera.map(o => o.nombre) };
  }

  /**
   * Abre un portafolio compartido: la persona elige UNA vez la carpeta compartida; cada ruta relativa de la definición se resuelve dentro de ella
   * (sin más diálogos). Lo que no exista aquí queda «falta». Queda enlazado y se mantiene al día solo. Si ya estaba abierto, sólo lo activa.
   * Desde un clic. Devuelve cuántos portafolios compartidos se abrieron.
   */
  async abrirCompartido(): Promise<{ ok: boolean; cancelado?: boolean; aviso?: string; abiertos?: string[] }> {
    const comp = this.comp;
    if (!comp) return { ok: false, aviso: tr('Este equipo no puede abrir portafolios compartidos; usa Chrome, Edge o la app de escritorio.') };
    const c = await comp.elegirCarpeta().catch(() => null);
    if (!c) return { ok: false, cancelado: true };
    if (!c.definiciones.length) return { ok: false, aviso: tr('Esa carpeta no tiene ningún portafolio compartido (archivo «.mdexa-portafolio.json»). Elige la carpeta donde se publicó.') };
    const abiertos: string[] = [], problemas: string[] = [];
    await this.enCola(async () => {
      let ultimo = '';
      for (const archivo of c.definiciones) {
        const ya = this.estado.portafolios.find(p => p.compartido?.dir === c.dir && p.compartido.archivo === archivo);
        if (ya) { ultimo = ya.id; abiertos.push(ya.nombre); await this.sincronizarCompartido(ya.id, true); continue; }
        const L = await comp.leerDefinicion(c.dir, archivo);
        if (L.estado !== 'ok' || L.texto === undefined) { problemas.push(tr('«{a}»: no se pudo leer.', { a: archivo })); continue; }
        const r = leerDefinicion(L.texto);
        if (!r.ok) { problemas.push(`«${archivo}»: ${r.error}`); continue; }
        const id = `p${this.ahora().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const nombre = nombrePortafolioUnico(r.definicion.nombre, this.estado.portafolios.map(p => p.nombre));
        const base: Portafolio = { id, nombre, origenes: [], compartido: { dir: c.dir, archivo, hash: '', modificado: 0, revision: 0 } };
        await this.cambiarLista([...this.estado.portafolios, base], id);
        await this.aplicarDefinicion(id, r.definicion, L);
        this.setInfo(id, { estado: 'ok', aviso: '', soloLectura: !(await comp.puedeEscribir(c.dir, archivo, false).catch(() => false)) });
        ultimo = id; abiertos.push(nombre);
      }
      if (ultimo) { guardarLS(ultimo); this.derivar({ activoId: ultimo }); await this.leerActivo(); }
    });
    if (!abiertos.length) return { ok: false, aviso: problemas.join('\n') || tr('No se pudo abrir el portafolio compartido.') };
    return { ok: true, abiertos, ...(problemas.length ? { aviso: problemas.join('\n') } : {}) };
  }

  /** Reconfirma el acceso a la carpeta compartida (desde un clic) y vuelve a leer la definición */
  async reconfirmarCompartido(id: string): Promise<boolean> {
    const v = this.estado.portafolios.find(p => p.id === id)?.compartido;
    const ok = v && this.comp ? await this.comp.pedirPermiso(v.dir).catch(() => false) : false;
    await this.enCola(async () => { await this.sincronizarCompartido(id, true); if (this.estado.activoId === id) await this.leerActivo(); });
    return ok;
  }

  /** Suelta el vínculo: el portafolio queda local con lo que tenía (orígenes, nombre y colores del equipo como propios). No toca la definición ni los archivos. */
  desvincular(id: string) {
    return this.enCola(async () => {
      const p = this.estado.portafolios.find(x => x.id === id); if (!p?.compartido) return;
      const dir = p.compartido.dir;
      const nuevo = sinVacios({ ...p, origenes: p.origenes.filter(o => !esFalta(o)).map(o => { const { rutaRel: _r, ...resto } = o; return resto; }), colores: coloresEfectivos(p.coloresEquipo, p.colores), coloresEquipo: undefined, compartido: undefined });
      if (!Object.keys(nuevo.colores ?? {}).length) delete nuevo.colores;
      const { [id]: _quitado, ...resto } = this.estado.compartidos;
      this.set({ compartidos: resto });
      await this.cambiarLista(this.estado.portafolios.map(x => (x.id === id ? nuevo : x)));
      if (!this.enUso(dir)) await this.alm.quitarOrigen(p.compartido.dir).catch(() => {});
    });
  }

  /** Elige el color SUGERIDO por el equipo para un proyecto (viaja en la definición; cada persona puede tapar el suyo con `colorear`) */
  colorearEquipo(ref: string, color: number | null): Promise<ResultadoCompartido> {
    return this.enCola(async () => {
      const act = this.activo; if (!act?.compartido || (color !== null && !colorValido(color))) return { ok: false };
      const o = act.origenes.find(x => x.rutaRel && (ref === x.id || ref.startsWith(x.id + '/')));
      if (!o) return { ok: false, aviso: tr('Este proyecto no es del portafolio compartido (es un origen sólo de este equipo).') };
      const archivo = o.tipo === 'archivo' ? o.nombre : ref.slice(o.id.length + 1);
      return this.editarCompartido(act.id, d => ({ ...d, origenes: d.origenes.map(x => {
        if (!(x.tipo === o.tipo && x.ruta === o.rutaRel)) return x;
        const cs = { ...(x.colores ?? {}) };
        if (color === null) delete cs[archivo]; else cs[archivo] = color;
        const { colores: _c, ...resto } = x;
        return Object.keys(cs).length ? { ...resto, colores: cs } : resto;
      }) }));
    });
  }

  /** Agrega orígenes (recién elegidos) a un portafolio compartido: los que están dentro de la carpeta compartida entran en la definición para todos; los de fuera quedan sólo en este equipo (con aviso) */
  private async sumarCompartido(nuevos: Origen[]): Promise<void> {
    const act = this.activo, v = act?.compartido, comp = this.comp; if (!act || !v || !comp) return;
    const rutas = await Promise.all(nuevos.map(o => comp.rutaRelativa(v.dir, o.id).catch(() => null)));
    const { dentro, fuera } = repartirPorCarpeta(nuevos, rutas);
    const avisos: string[] = [];
    if (dentro.length) {
      const rel = new Map(dentro.map(d => [d.origen.id, d.ruta]));
      const conRuta = act.origenes.map(o => o);
      for (const d of dentro) if (!conRuta.some(o => o.id === d.origen.id)) conRuta.push({ ...d.origen, rutaRel: d.ruta });
      const ps = this.estado.portafolios.map(x => (x.id === act.id ? { ...x, origenes: conRuta.map(o => (rel.has(o.id) ? { ...o, rutaRel: rel.get(o.id)! } : o)) } : x));
      // se anota localmente para que `definicionDe` los vea; si no se logra escribir, se deshace
      const antes = this.estado.portafolios;
      this.estado = { ...this.estado, portafolios: ps };
      const r = await this.editarCompartido(act.id, d => d);
      if (!r.ok) { this.estado = { ...this.estado, portafolios: antes }; avisos.push(r.aviso ?? ''); }
      else if (r.conflictos?.length) avisos.push(...r.conflictos);
    }
    if (fuera.length) {
      await this.sumar(fuera);
      avisos.push(tr('{n|Este proyecto está fuera|Estos proyectos están fuera} de la carpeta compartida y sólo lo verás tú: {a}', { n: fuera.length, a: fuera.map(o => o.nombre).join(', ') }));
    }
    this.avisoPendiente = avisos.filter(Boolean).join('\n');
  }
}
