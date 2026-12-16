import { tr, localeCore, firmaAviso,
  agregarImagenes, carpetaImagenes, filtrarImagenes, nombreVisible, quitarImagen, rutaImagen,
  absorberPropios, calcularNovedades, claveNota, compararRespaldo, hashTxt, restaurarRespaldo, sinCandado, sinNovedades,
  type Novedades, type Respaldo, candadoNuevo, decidirEscritura, decidirToma, deshacer, foto, historialVacio, parseMD, puedeSoltar, rehacer,
  quitarHitosAjenos, registrarDeshacer, toMD, VERSION_MDEXA, VERSION_TXT, type Documento, type Foto, type Historial,
} from '@mdexa/core';
import type { Almacenamiento, ArchivoAbierto } from '../almacenamiento/tipos';
import { localEnMemoria, type Local } from '../almacenamiento/local';

type Que = 'la nota' | 'el aviso' | 'el cambio' | 'la subtarea' | 'la imagen';
/** Mensajes de `editarSinTomar` según lo que se guarda (frases completas por caso para que concuerden en cada idioma) */
const MSG_QUE: Record<Que, { permiso(): string; tomado(p: string): string; error(e: string): string }> = {
  'la nota': { permiso: () => tr('Se necesita permiso de escritura para guardar la nota.'), tomado: p => tr('{p} acaba de tomar el archivo, así que la nota no se pudo guardar. Inténtalo cuando lo suelte.', { p }), error: e => tr('No se pudo guardar la nota: {e}', { e }) },
  'el aviso': { permiso: () => tr('Se necesita permiso de escritura para guardar el aviso.'), tomado: p => tr('{p} acaba de tomar el archivo, así que el aviso no se pudo guardar. Inténtalo cuando lo suelte.', { p }), error: e => tr('No se pudo guardar el aviso: {e}', { e }) },
  'el cambio': { permiso: () => tr('Se necesita permiso de escritura para guardar el cambio.'), tomado: p => tr('{p} acaba de tomar el archivo, así que el cambio no se pudo guardar. Inténtalo cuando lo suelte.', { p }), error: e => tr('No se pudo guardar el cambio: {e}', { e }) },
  'la subtarea': { permiso: () => tr('Se necesita permiso de escritura para guardar la subtarea.'), tomado: p => tr('{p} acaba de tomar el archivo, así que la subtarea no se pudo guardar. Inténtalo cuando lo suelte.', { p }), error: e => tr('No se pudo guardar la subtarea: {e}', { e }) },
  'la imagen': { permiso: () => tr('Se necesita permiso de escritura para guardar la imagen.'), tomado: p => tr('{p} acaba de tomar el archivo, así que la imagen no se pudo guardar. Inténtalo cuando lo suelte.', { p }), error: e => tr('No se pudo guardar la imagen: {e}', { e }) },
};

export interface Interaccion {
  confirmar(mensaje: string): Promise<boolean>;
  avisar(mensaje: string): void;
  /** Pide el nombre de quien edita (null si cancela) */
  pedirUsuario(): Promise<string | null>;
}

export interface EstadoSesion {
  doc: Documento | null;
  nombre: string;
  modo: 'lectura' | 'edicion';
  usuario: string;
  /** El archivo lo guardó una versión más nueva: sólo se puede ver */
  masNuevo: boolean;
  error: string;
  guardado: Date | null;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  novedades: Novedades;
  /** ¿Se puede escribir el archivo abierto? (false en navegadores sin File System Access API) */
  puedeEscribir: boolean;
  /** Copia local (navegador sin File System Access): se edita en memoria, sin candado ni escritura al archivo */
  copiaLocal: boolean;
  /** Copia local: lo que se ve viene de la copia guardada en este navegador, que puede no ser la más reciente */
  copiaRestaurada: boolean;
  /** Copia local: hay cambios que no se han descargado */
  sinDescargar: boolean;
  /** Cuándo viste por última vez este archivo (base de las novedades) */
  vistoFecha: string;
  /** Momento (ms) en que el archivo tomado se soltará solo por inactividad; null si no hay cuenta */
  sueltaEn: number | null;
  /** Se soltó solo por inactividad: minutos sin cambios (la app lo muestra en una pantalla hasta que se cierre); null = nada que mostrar */
  soltadoPorInactividad: number | null;
  /** Último archivo, a la espera de un clic para reabrirlo ('' = ninguno) */
  pendiente: string;
}

export interface OpcionesSesion {
  almacen: Almacenamiento;
  ui: Interaccion;
  usuario?: string;
  guardarUsuario?: (u: string) => void;
  /** ms entre renovaciones del candado (por defecto 60 s) */
  latidoMs?: number;
  /** ms sin cambios tuyos tras los que el archivo se suelta solo (por defecto 5 min; 0 = no soltar solo) */
  inactividadMs?: number;
  /** Datos locales: lo que has visto y los respaldos */
  local?: Local;
}

/** Sin cambios del usuario durante este tiempo, el archivo tomado se suelta solo */
export const INACTIVIDAD_ARCHIVO = 5 * 60e3;
const MAX_RESPALDOS = 40, RESPALDO_AUTO = 10 * 60e3, VISITA_MIN = 60e3;

const fmtHora = (iso: string) => new Date(iso).toLocaleString(localeCore(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Sesión de trabajo sobre un .md: lectura, candado de edición, escritura en cola, bitácora y deshacer.
 * Es un store externo (subscribe/getSnapshot) para usarlo con useSyncExternalStore.
 */
export class Sesion {
  private estado: EstadoSesion;
  private oyentes = new Set<() => void>();
  private previo: Foto = {};
  private historial: Historial = historialVacio();
  private textoCargado = '';
  private cola: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setInterval> | null = null;
  private timerInact: ReturnType<typeof setTimeout> | null = null;
  private ultimoCambio = 0;
  private readonly alm: Almacenamiento;
  private readonly copiaLocal: boolean;
  private readonly ui: Interaccion;
  private readonly local: Local;
  private visto: Foto | null = null;
  private vistoFecha = '';
  private notasVistas = new Set<string>();
  /** Avisos del tablón que ya viste (por firma) y los que había en el último estado conocido del archivo */
  private avisosVistos = new Set<string>();
  private firmasAvisos = new Set<string>();
  private inicioVisita = 0;
  private mencionesAvisadas = new Set<string>();
  private ultimoRespaldoT = 0;

  constructor(private op: OpcionesSesion) {
    this.alm = op.almacen; this.ui = op.ui; this.copiaLocal = !!op.almacen.copiaLocal;
    this.estado = { doc: null, nombre: '', modo: 'lectura', usuario: op.usuario ?? '', masNuevo: false, error: '', guardado: null, puedeDeshacer: false, puedeRehacer: false, novedades: sinNovedades(), puedeEscribir: true, copiaLocal: !!op.almacen.copiaLocal, copiaRestaurada: false, sinDescargar: false, vistoFecha: '', sueltaEn: null, soltadoPorInactividad: null, pendiente: '' };
    this.local = op.local ?? localEnMemoria();
  }

  subscribe = (f: () => void) => { this.oyentes.add(f); return () => { this.oyentes.delete(f); }; };
  getSnapshot = () => this.estado;
  private set(p: Partial<EstadoSesion>) { this.estado = { ...this.estado, ...p }; this.oyentes.forEach(f => f()); }
  private flags() { this.set({ puedeDeshacer: this.historial.pasadas.length > 0, puedeRehacer: this.historial.futuras.length > 0 }); }

  /* ---------- lectura ---------- */

  private aplicar(texto: string, nombre = this.estado.nombre): Documento {
    const doc = parseMD(texto);
    this.textoCargado = texto; this.previo = foto(doc.actividades, doc.hitos); this.firmasAvisos = new Set(doc.avisos.map(firmaAviso));
    this.historial = registrarDeshacer(historialVacio(), doc);   // estado base: el primer cambio también se puede deshacer
    this.set({ doc, nombre, masNuevo: (doc.meta.version || 0) > VERSION_MDEXA, error: '', pendiente: '' });
    this.flags();
    this.recalcular();
    return doc;
  }

  abrir() { return this.cargarYAvisar(() => this.alm.abrir()); }
  /** Abre uno de los archivos recientes (navegador) */
  abrirReciente(i: number) { return this.cargarYAvisar(() => this.alm.abrirReciente!(i)); }
  /** Como el original: al abrir un archivo desde «Abrir» se avisa «Abierto: nombre» */
  private async cargarYAvisar(leer: () => Promise<ArchivoAbierto | null>) {
    let abierto: string | null = null;
    await this.cargar(async () => { const a = await leer(); abierto = a?.nombre ?? null; return a; });
    if (abierto && !this.estado.error) this.ui.avisar(tr('Abierto: {n}', { n: abierto }));
  }
  /** Abre un proyecto del Portafolio como archivo actual (en el navegador, llamar desde un clic) */
  async abrirRef(ref: string) {
    if (!this.alm.abrirRef) return false;
    let abierto = false;
    await this.cargar(async () => {
      const a = await this.alm.abrirRef!(ref);
      if (!a) this.set({ error: tr('No se pudo abrir el proyecto: no se encuentra o falta el permiso.') });
      else abierto = true;
      return a;
    });
    return abierto && !this.estado.error;
  }
  /** Vuelve a abrir el último archivo (tras recargar la página, el navegador pide confirmarlo con un clic) */
  abrirPendiente() { return this.cargar(() => this.alm.abrirPendiente!()); }

  private async cargar(leer: () => Promise<ArchivoAbierto | null>) {
    if (!(await this.soltar())) return;
    try {
      const a = await leer();
      if (a) {
        await this.cerrarVisita();
        this.visto = null;
        this.aplicar(a.texto, a.nombre); this.set({ modo: 'lectura', puedeEscribir: this.alm.puedeEscribir(), copiaRestaurada: false, sinDescargar: false });
        await this.cargarVisto(a.nombre);
        await this.respaldar('Al abrir el archivo', a.texto);
        this.avisarMenciones();
      }
    } catch (e) { this.set({ error: tr('No se pudo abrir: {e}', { e: (e as Error).message }) }); }
  }

  async refrescar({ silencioso = false } = {}) {
    let a: ArchivoAbierto | null;
    try { a = await this.alm.releer(); } catch (e) { if (!silencioso) this.set({ error: tr('No se pudo leer el archivo: {e}', { e: (e as Error).message }) }); return; }
    if (!a) { if (!silencioso && this.copiaLocal) this.ui.avisar(tr('En este navegador vuelve a abrir el archivo con "Abrir .md".')); return; }
    const d = parseMD(a.texto);
    if (this.estado.modo === 'edicion') {
      if (d.candado && d.candado.usuario !== this.estado.usuario) this.perderCandado(d, a.texto);
      else if (!silencioso) this.ui.avisar(tr('Tienes el archivo tomado: ya estás viendo la versión más reciente.'));
      return;
    }
    if (a.texto !== this.textoCargado) {
      const antes = this.estado.novedades.total;
      this.aplicar(a.texto); void this.respaldar('Cambios de otra persona', a.texto);
      const n = this.estado.novedades.total;
      this.ui.avisar(n > antes ? tr('Llegaron cambios: {n} {n|novedad|novedades} desde tu última visita', { n }) : tr('Archivo actualizado'));
      this.avisarMenciones();
    }
    else if (!silencioso) this.ui.avisar(tr('Archivo actualizado'));
  }

  /* ---------- candado ---------- */

  private async asegurarUsuario(): Promise<boolean> {
    if (this.estado.usuario) return true;
    const n = (await this.ui.pedirUsuario())?.trim();
    if (!n) return false;
    this.op.guardarUsuario?.(n); this.set({ usuario: n });
    return true;
  }

  async tomar() {
    const { modo, doc } = this.estado;
    if (modo === 'edicion' || !doc) return;
    if (this.copiaLocal) return this.tomarCopia(doc);
    if (!this.alm.puedeEscribir()) { this.ui.avisar(tr('Este navegador no permite escribir el archivo. Usa Chrome o Edge.')); return; }
    try { if (!(await this.alm.permisoEscritura())) { this.ui.avisar(tr('Se necesita permiso de escritura para editar el archivo.')); return; } }
    catch (e) { this.ui.avisar(tr('Vuelve a intentarlo. ({e})', { e: (e as Error).message })); return; }
    if (!(await this.asegurarUsuario())) return;
    const a = await this.alm.releer();
    if (!a) return;
    const d = parseMD(a.texto), decision = decidirToma(d, this.estado.usuario);
    if (decision.tipo === 'masNuevo') { this.aplicar(a.texto); this.ui.avisar(this.avisoVersion(d)); return; }
    if (decision.tipo === 'ocupado') {
      this.aplicar(a.texto);
      this.ui.avisar(tr('{p} está editando el archivo desde {h}. Espera a que lo suelte.', { p: decision.por, h: fmtHora(decision.desde) }));
      return;
    }
    if (decision.tipo === 'abandonado' && !(await this.ui.confirmar(
      tr('{p} tomó el archivo, pero no tiene actividad desde {h}. Puede que haya cerrado sin soltarlo.\n\n¿Tomarlo tú?', { p: decision.por, h: fmtHora(decision.latido) })))) return;
    await this.respaldar('Antes de editar', a.texto);
    const doc2 = this.aplicar(a.texto);
    this.set({ doc: { ...doc2, candado: candadoNuevo(d.candado, this.estado.usuario) }, modo: 'edicion' });
    await this.escribirAhora(true);
    this.iniciarLatido();
    this.ui.avisar(tr('Archivo tomado. Nadie más puede editarlo hasta que lo sueltes.'));
  }

  /** Copia local: «Editar» entra a editar en memoria, sin candado ni escritura al archivo compartido */
  private async tomarCopia(doc: Documento) {
    if (this.estado.masNuevo) { this.ui.avisar(this.avisoVersion(doc)); return; }
    if (this.estado.copiaRestaurada && !(await this.ui.confirmar(tr('Estás viendo la copia guardada en este navegador, que puede no ser la más reciente. ¿Editarla de todos modos?')))) return;
    this.set({ modo: 'edicion' });
  }

  /** Copia local: la persona descargó el .md, así que ya no hay cambios pendientes */
  marcarDescargado() { this.set({ sinDescargar: false }); }

  /**
   * Crea un archivo nuevo con `doc` (un sprint o un proyecto vacío) y pasa a editarlo. Antes suelta el archivo actual.
   * Devuelve false si se canceló o si sólo se pudo descargar (en navegadores sin acceso a archivos).
   */
  async nuevoArchivo(doc: Documento, sugerido: string, respaldoPrevio?: string): Promise<boolean> {
    if (!(await this.asegurarUsuario())) return false;
    if (respaldoPrevio) await this.respaldar(respaldoPrevio);
    if (!(await this.soltar())) return false;
    await this.cerrarVisita();
    const conCandado = this.copiaLocal ? doc : { ...doc, candado: candadoNuevo(null, this.estado.usuario) }, texto = toMD(conCandado);
    let nombre: string | null;
    try { nombre = await this.alm.crear(sugerido, texto); } catch (e) { this.set({ error: tr('No se pudo crear el archivo: {e}', { e: (e as Error).message }) }); return false; }
    if (!nombre) { this.ui.avisar(this.alm.puedeEscribir() ? tr('Creación cancelada') : tr('Se descargó {n}. Ábrelo con "Abrir .md" para editarlo.', { n: sugerido })); return false; }
    await this.local.set(`visto|${nombre}`, null);
    this.visto = null;
    this.aplicar(texto, nombre);
    this.set({ modo: 'edicion', puedeEscribir: true, copiaRestaurada: false, sinDescargar: this.copiaLocal });
    await this.cargarVisto(nombre);
    if (!this.copiaLocal) this.iniciarLatido();
    await this.respaldar('Al crear el archivo');
    return true;
  }

  /** Libera un candado que quedó a tu nombre (p. ej. al recargar la página mientras editabas) */
  async liberar() {
    if (this.estado.modo === 'edicion') return;
    try {
      if (!(await this.alm.permisoEscritura())) return;
      const a = await this.alm.releer();
      if (!a) return;
      const d = parseMD(a.texto);
      if ((d.meta.version || 0) > VERSION_MDEXA) { this.aplicar(a.texto); this.ui.avisar(this.avisoVersion(d)); return; }
      if (d.candado && d.candado.usuario === this.estado.usuario) {
        const doc = { ...d, candado: null };
        await this.escribir(doc); this.aplicar(toMD(doc));
      }
      this.ui.avisar(tr('Archivo liberado'));
    } catch (e) { this.set({ error: tr('No se pudo liberar: {e}', { e: (e as Error).message }) }); }
  }

  async soltar(): Promise<boolean> {
    if (this.estado.modo !== 'edicion') return true;
    if (this.copiaLocal) {   // salir de edición: no hay candado que soltar; los cambios sin descargar se confirman
      if (this.estado.sinDescargar && !(await this.ui.confirmar(tr('Hay cambios que no has descargado. ¿Salir de edición de todos modos?')))) return false;
      this.set({ modo: 'lectura' });
      return true;
    }
    this.detenerLatido();
    this.absorber(false);
    void this.respaldar('Al soltar el archivo');
    this.cola = this.cola.then(async () => {
      const a = await this.alm.releer();
      if (!a) return;
      const d = parseMD(a.texto);
      if (!puedeSoltar(d, this.estado.usuario)) { if ((d.meta.version || 0) > VERSION_MDEXA) this.aplicar(a.texto); return; }
      const doc = { ...this.estado.doc!, candado: null };
      this.set({ doc });
      await this.escribir(doc);
    }).catch(e => this.set({ error: tr('No se pudo soltar el archivo: {e}', { e: (e as Error).message }) }));
    await this.cola;
    this.set({ modo: 'lectura', doc: this.estado.doc && { ...this.estado.doc, candado: null } });
    this.historial = historialVacio(); this.flags();
    this.ui.avisar(tr('Archivo liberado'));
    return true;
  }

  private avisoVersion(d: Documento) {
    return tr('Este archivo lo guardó una versión más nueva de MDexa (v{a}) y tú tienes la v{b}. Puedes ver todo, pero no se permite guardar cambios.', { a: d.meta.versionTxt || d.meta.version, b: VERSION_TXT });
  }

  private perderCandado(d: Documento, texto: string) {
    this.detenerLatido();
    this.aplicar(texto);
    this.set({ modo: 'lectura' });
    this.ui.avisar(tr('{p} tomó el archivo. Lo que ya se había guardado se conserva, pero ya no puedes editar hasta que lo suelte.', { p: d.candado?.usuario ?? '' }));
  }
  private perderPorVersion(d: Documento, texto: string) {
    this.detenerLatido(); this.aplicar(texto); this.set({ modo: 'lectura' }); this.ui.avisar(this.avisoVersion(d));
  }

  private iniciarLatido() {
    this.detenerLatido();
    this.actividad(); if (this.op.inactividadMs !== 0) this.armarInactividad();
    this.timer = setInterval(() => {
      this.guardar();
      if (Date.now() - this.ultimoRespaldoT > RESPALDO_AUTO) void this.respaldar('Automático mientras editabas');
    }, this.op.latidoMs ?? 60e3);
  }
  private detenerLatido() {
    if (this.timer) clearInterval(this.timer); this.timer = null;
    if (this.timerInact) clearTimeout(this.timerInact); this.timerInact = null;
    if (this.estado.sueltaEn !== null) this.set({ sueltaEn: null });
  }
  /** Un cambio tuyo reinicia la cuenta de inactividad (los latidos no cuentan) */
  private actividad() {
    this.ultimoCambio = Date.now();
    if (this.timerInact) this.set({ sueltaEn: this.ultimoCambio + (this.op.inactividadMs ?? INACTIVIDAD_ARCHIVO) });
  }
  private armarInactividad(ms = this.op.inactividadMs ?? INACTIVIDAD_ARCHIVO) {
    if (this.timerInact) clearTimeout(this.timerInact);
    this.timerInact = setTimeout(() => void this.alInactividad(), ms);
    this.set({ sueltaEn: Date.now() + ms });
  }
  /** La persona cerró la pantalla de «soltado por inactividad» */
  cerrarAvisoInactividad() { if (this.estado.soltadoPorInactividad !== null) this.set({ soltadoPorInactividad: null }); }
  private async alInactividad() {
    this.timerInact = null;
    if (this.estado.modo !== 'edicion' || this.copiaLocal) return;
    const limite = this.op.inactividadMs ?? INACTIVIDAD_ARCHIVO, falta = limite - (Date.now() - this.ultimoCambio);
    if (falta > 0) { this.armarInactividad(falta); return; }   // hubo un cambio mientras esperaba
    if (!(await this.soltar())) return;
    this.set({ soltadoPorInactividad: Math.max(1, Math.round(limite / 60e3)) });
  }
  /** Libera recursos (timers); no escribe */
  destruir() { this.detenerLatido(); this.oyentes.clear(); }

  /* ---------- edición ---------- */

  /** Cambia el nombre de quien edita */
  async cambiarUsuario(nombre?: string) {
    if (this.estado.modo === 'edicion') { this.ui.avisar(tr('Suelta el archivo antes de cambiar de usuario.')); return; }
    const n = (nombre ?? (await this.ui.pedirUsuario()))?.trim();
    if (!n) return;
    this.op.guardarUsuario?.(n); this.set({ usuario: n }); this.recalcular();
  }

  /** Al iniciar: en escritorio reabre el último archivo y se queda atento a cambios en disco */
  private iniciado = false;
  async iniciar() {
    if (this.iniciado) return;
    this.iniciado = true;
    if (this.alm.alCambiar) this.alm.alCambiar(() => { if (this.estado.modo === 'lectura') void this.refrescar({ silencioso: true }); });
    if (!this.alm.reabrirUltimo) return;
    try {
      const a = await this.alm.reabrirUltimo();
      if (!a) { const p = await this.alm.pendiente?.(); if (p && !this.estado.doc) this.set({ pendiente: p }); return; }
      this.visto = null; this.aplicar(a.texto, a.nombre); this.set({ modo: 'lectura', puedeEscribir: this.alm.puedeEscribir(), copiaRestaurada: !!a.restaurado });
      await this.cargarVisto(a.nombre); await this.respaldar('Al abrir el archivo', a.texto); this.avisarMenciones();
    } catch { /* sin archivo previo */ }
  }

  /** El almacenamiento (la ventana de imágenes lo usa para mostrar y pedir acceso a la carpeta) */
  get almacen(): Almacenamiento { return this.alm; }

  /**
   * Guarda imágenes en la carpeta junto al .md y las anota en el archivo (sin tomarlo, si nadie más lo edita).
   * Pide acceso a la carpeta la primera vez. Devuelve true si quedó guardada al menos una.
   */
  async agregarImagenes(id: number, archivos: File[]): Promise<boolean> {
    const { validas, grandes } = filtrarImagenes(archivos);
    if (grandes.length) this.ui.avisar(tr('Se omitieron {n} {n|imagen mayor|imágenes mayores} a 15 MB.', { n: grandes.length }));
    if (!validas.length || !(await this.asegurarUsuario())) return false;
    if (!(await this.alm.imagenesAcceso())) {
      const r = await this.alm.pedirCarpeta();
      if (!r.ok) { if (r.aviso) this.ui.avisar(r.aviso); return false; }
    }
    const carpeta = carpetaImagenes(this.estado.nombre), nuevas: { act: number; fecha: string; autor: string; nombre: string; archivo: string }[] = [];
    try {
      for (const f of validas) {
        const ahora = new Date(), archivo = rutaImagen(carpeta, id, f.type, f.name, ahora, Math.random().toString(36).slice(2, 6));
        await this.alm.guardarImagen(archivo, f);
        nuevas.push({ act: id, fecha: ahora.toISOString(), autor: this.estado.usuario, nombre: nombreVisible(f.name, ahora.toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })), archivo });
      }
    } catch (e) { this.ui.avisar(tr('No se pudo guardar la imagen en la carpeta: {e}', { e: (e as Error).message })); if (!nuevas.length) return false; }
    const ok = await this.editarSinTomar(d => agregarImagenes(d, id, nuevas, this.estado.usuario), 'la imagen');
    // Si no se pudo anotar (p. ej. otra persona tomó el archivo) los archivos recién guardados no quedan huérfanos en la carpeta
    if (!ok) for (const n of nuevas) await this.alm.borrarImagen(n.archivo).catch(() => {});
    if (ok) this.ui.avisar(nuevas.length === 1 ? tr('Imagen agregada') : tr('{n} imágenes agregadas', { n: nuevas.length }));
    return ok;
  }
  /** Quita la imagen del archivo y borra su archivo de la carpeta */
  async borrarImagen(archivo: string): Promise<boolean> {
    const ok = await this.editarSinTomar(d => quitarImagen(d, archivo, this.estado.usuario), 'el cambio');
    if (ok) { await this.alm.borrarImagen(archivo); this.ui.avisar(tr('Imagen eliminada')); }
    return ok;
  }

  /** Guarda de inmediato (Ctrl+S) */
  guardarAhora() { this.guardar(); }

  /** Muestra un mensaje al usuario (lo usan las vistas) */
  avisar(m: string) { this.ui.avisar(m); }

  /** Aplica un cambio al documento (sólo con el archivo tomado) y lo guarda. */
  editar(fn: (d: Documento) => Documento) {
    const { doc, modo } = this.estado;
    if (modo !== 'edicion' || !doc) return;
    const cambiado = fn(doc);
    if (cambiado === doc) return;
    this.actividad();
    // Una actividad que cambia de negocio deja el hito que ya no le corresponde
    const { doc: nuevo, quitados } = quitarHitosAjenos(doc, cambiado);
    this.set({ doc: nuevo });
    this.guardar();
    if (quitados) this.ui.avisar(quitados === 1 ? tr('Una actividad dejó su hito porque es de otro negocio (se puede deshacer)') : tr('{n} actividades dejaron su hito porque es de otro negocio (se puede deshacer)', { n: quitados }));
  }

  /**
   * Como `editar`, pero sin tener el archivo tomado (las notas se pueden escribir así): lee el archivo,
   * aplica el cambio y escribe en un solo paso, siempre que nadie más lo esté editando.
   */
  async editarSinTomar(fn: (d: Documento) => Documento, que: Que = 'la nota'): Promise<boolean> {
    if (this.estado.modo === 'edicion') { this.editar(fn); return true; }
    if (!this.estado.doc) return false;
    if (this.copiaLocal) {   // sin archivo compartido: el cambio se aplica a la copia en memoria
      if (this.estado.masNuevo) { this.ui.avisar(this.avisoVersion(this.estado.doc)); return false; }
      const nuevo = fn(this.estado.doc);
      if (nuevo === this.estado.doc) return false;
      this.set({ doc: nuevo, sinDescargar: true });
      this.absorber(false);
      this.cola = this.cola.then(() => this.escribir(this.estado.doc!)).catch(e => this.set({ error: MSG_QUE[que].error((e as Error).message) }));
      await this.cola;
      return true;
    }
    if (!this.alm.puedeEscribir()) { this.ui.avisar(tr('Este navegador no permite escribir el archivo. Usa Chrome o Edge.')); return false; }
    try { if (!(await this.alm.permisoEscritura())) { this.ui.avisar(MSG_QUE[que].permiso()); return false; } }
    catch (e) { this.ui.avisar(tr('Vuelve a intentarlo. ({e})', { e: (e as Error).message })); return false; }
    if (!(await this.asegurarUsuario())) return false;
    let ok = false;
    this.cola = this.cola.then(async () => {
      const a = await this.alm.releer();
      if (!a) return;
      const d = parseMD(a.texto), dec = decidirEscritura(d, this.estado.usuario);
      if (dec === 'masNuevo') { this.aplicar(a.texto); this.ui.avisar(this.avisoVersion(d)); return; }
      if (dec === 'perdido') {
        this.aplicar(a.texto);
        this.ui.avisar(MSG_QUE[que].tomado(d.candado?.usuario ?? ''));
        return;
      }
      this.aplicar(a.texto);
      const nuevo = fn(d);
      if (nuevo === d) return;
      this.set({ doc: nuevo });
      this.absorber(false);
      await this.escribir(this.estado.doc!);
      this.set({ guardado: new Date() });
      ok = true;
    }).catch(e => this.set({ error: MSG_QUE[que].error((e as Error).message) }));
    await this.cola;
    return ok;
  }

  deshacer() { this.mover(deshacer, tr('Deshecho'), tr('No hay nada que deshacer')); }
  rehacer() { this.mover(rehacer, tr('Rehecho'), tr('No hay nada que rehacer')); }
  private mover(f: typeof deshacer, ok: string, vacio: string) {
    const { doc, modo } = this.estado;
    if (modo !== 'edicion' || !doc) { this.ui.avisar(tr('Toma el archivo para deshacer cambios')); return; }
    const r = f(this.historial, doc);
    if (!r) { this.ui.avisar(vacio); return; }
    this.actividad();
    this.historial = r.h; this.set({ doc: r.doc });
    this.guardar(true);
    this.ui.avisar(`${ok}: ${r.d}`);
  }

  /** Bitácora y recurrentes: incorpora lo que acabas de cambiar al documento */
  private absorber(restaurando: boolean) {
    const { doc, usuario } = this.estado;
    if (!doc) return;
    const r = absorberPropios(doc, this.previo, usuario || 'Sin nombre', { restaurando });
    // Tus propios cambios no son novedades: se incorporan a lo "visto"
    if (this.visto) {
      for (const id of Object.keys(r.previo).map(Number)) if (JSON.stringify(r.previo[id]) !== JSON.stringify(this.previo[id])) this.visto[id] = r.previo[id];
      for (const id of Object.keys(this.previo).map(Number)) if (!r.previo[id]) delete this.visto[id];
    }
    // Tus propios avisos (nuevos o editados) tampoco son novedades
    for (const a of r.doc.avisos) { const k = firmaAviso(a); if (!this.firmasAvisos.has(k)) this.avisosVistos.add(k); }
    this.firmasAvisos = new Set(r.doc.avisos.map(firmaAviso));
    this.previo = r.previo;
    this.set({ doc: r.doc });
    this.guardarVisto(); this.recalcular();
    if (r.creadas.length) this.ui.avisar(r.creadas.length === 1 ? tr('Se repite: se creó #{n}', { n: r.creadas[0].id }) : tr('Se crearon {n} actividades recurrentes', { n: r.creadas.length }));
  }

  private guardar(restaurando = false) {
    if (this.estado.modo !== 'edicion' || !this.estado.doc) return;
    this.historial = registrarDeshacer(this.historial, this.estado.doc);
    this.absorber(restaurando);
    this.historial = registrarDeshacer(this.historial, this.estado.doc!);   // incluye lo creado por recurrencia
    this.flags();
    if (this.copiaLocal) {   // sin candado ni archivo compartido: sólo se actualiza la copia del navegador
      this.set({ sinDescargar: true });
      this.cola = this.cola.then(() => this.escribir(this.estado.doc!)).catch(e => this.set({ error: tr('No se pudo guardar: {e}', { e: (e as Error).message }) }));
      return;
    }
    this.cola = this.cola.then(() => this.escribirAhora()).catch(e => this.set({ error: tr('No se pudo guardar: {e}', { e: (e as Error).message }) }));
  }

  private async escribir(doc: Documento) {
    const md = toMD(doc);
    await this.alm.escribir(md);
    this.textoCargado = md;
  }

  private async escribirAhora(sinVerificar = false) {
    if (this.estado.modo !== 'edicion') return;
    if (!sinVerificar) {
      const a = await this.alm.releer();
      if (a) {
        const d = parseMD(a.texto), dec = decidirEscritura(d, this.estado.usuario);
        if (dec === 'masNuevo') return this.perderPorVersion(d, a.texto);
        if (dec === 'perdido') return this.perderCandado(d, a.texto);
      }
    }
    const doc = this.estado.doc!;
    const conLatido = { ...doc, candado: { ...(doc.candado ?? candadoNuevo(null, this.estado.usuario)), latido: new Date().toISOString() } };
    this.set({ doc: conLatido });
    await this.escribir(conLatido);
    this.set({ guardado: new Date() });
  }

  /* ---------- novedades (lo que viste la última vez; sólo en este equipo) ---------- */

  private claveVisto = () => `visto|${this.estado.nombre}`;
  private guardarVisto() {
    if (!this.estado.nombre || !this.visto) return;
    void this.local.set(this.claveVisto(), { fecha: this.vistoFecha, acts: this.visto, notas: [...this.notasVistas], avisos: [...this.avisosVistos] });
  }
  private async cargarVisto(nombre: string) {
    const v = await this.local.get<{ fecha: string; acts: Foto; notas?: string[]; avisos?: string[] }>(`visto|${nombre}`);
    const doc = this.estado.doc;
    if (!doc) return;
    if (v?.acts) {
      this.visto = v.acts; this.vistoFecha = v.fecha;
      this.notasVistas = new Set(v.notas || doc.notas.filter(n => n.fecha <= v.fecha).map(claveNota));
      this.avisosVistos = new Set(v.avisos ?? doc.avisos.map(firmaAviso));   // sin datos (versión anterior): lo que ya había cuenta como visto
    } else {   // primera vez con este archivo: lo que hay ahora es la base, sin novedades
      this.visto = foto(doc.actividades, doc.hitos); this.vistoFecha = new Date().toISOString(); this.notasVistas = new Set(doc.notas.map(claveNota)); this.avisosVistos = new Set(doc.avisos.map(firmaAviso));
      this.guardarVisto();
    }
    this.inicioVisita = Date.now(); this.mencionesAvisadas = new Set();
    this.set({ vistoFecha: this.vistoFecha });
    this.recalcular();
  }
  /** Vuelve a leer lo que «viste» de este archivo (lo cambió otra parte de la app, como las Novedades del Portafolio) */
  async releerVisto() { if (this.estado.doc && this.estado.nombre) await this.cargarVisto(this.estado.nombre); }
  private recalcular() {
    const { doc, usuario } = this.estado;
    this.set({ novedades: doc ? calcularNovedades(doc, this.visto, this.notasVistas, usuario, this.avisosVistos) : sinNovedades() });
  }
  private avisarMenciones() {
    const enAvisos = this.estado.novedades.avisosMenciones.filter(a => !this.mencionesAvisadas.has('aviso|' + firmaAviso(a)));
    if (enAvisos.length) {
      enAvisos.forEach(a => this.mencionesAvisadas.add('aviso|' + firmaAviso(a)));
      this.ui.avisar(enAvisos.length === 1 ? tr('@ {a} te mencionó en un aviso ({c}) · revisa Avisos', { a: enAvisos[0]!.autor, c: enAvisos[0]!.categoria }) : tr('@ Te mencionaron en {n} avisos · revisa Avisos', { n: enAvisos.length }));
      return;
    }
    const nuevas = this.estado.novedades.menciones.filter(n => !this.mencionesAvisadas.has(claveNota(n)));
    if (!nuevas.length) return;
    nuevas.forEach(n => this.mencionesAvisadas.add(claveNota(n)));
    this.ui.avisar(nuevas.length === 1 ? tr('@ {a} te mencionó en #{n} · revisa Novedades', { a: nuevas[0].autor, n: nuevas[0].act }) : tr('@ Te mencionaron {n} veces · revisa Novedades', { n: nuevas.length }));
  }
  /** Marca como vista una actividad (o todo, sin argumento) */
  marcarVisto(id: number | null = null) {
    const doc = this.estado.doc;
    if (!doc || !this.visto) return;
    const actual = foto(doc.actividades, doc.hitos);
    if (id === null) { this.visto = actual; this.vistoFecha = new Date().toISOString(); this.notasVistas = new Set(doc.notas.map(claveNota)); this.avisosVistos = new Set(doc.avisos.map(firmaAviso)); }
    else if (actual[id]) this.visto[id] = actual[id]; else delete this.visto[id];
    this.guardarVisto(); this.set({ vistoFecha: this.vistoFecha }); this.recalcular();
  }
  /** Al abrir el tablón de avisos, todos los que hay se dan por vistos */
  marcarAvisosVistos() {
    const doc = this.estado.doc;
    if (!doc || !this.visto) return;
    this.avisosVistos = new Set(doc.avisos.map(firmaAviso));
    this.guardarVisto(); this.recalcular();
  }
  marcarNotasVistas(notas: { act: number; fecha: string; autor: string }[]) {
    notas.forEach(n => this.notasVistas.add(claveNota(n)));
    this.guardarVisto(); this.recalcular();
  }
  /** Al salir (cerrar, recargar, abrir otro) tras un rato, lo visto se vuelve la nueva base */
  async cerrarVisita() {
    const doc = this.estado.doc;
    if (!doc || !this.visto || Date.now() - this.inicioVisita < VISITA_MIN) return;
    this.visto = foto(doc.actividades, doc.hitos); this.vistoFecha = new Date().toISOString(); this.notasVistas = new Set(doc.notas.map(claveNota)); this.avisosVistos = new Set(doc.avisos.map(firmaAviso));
    this.guardarVisto();
  }

  /* ---------- respaldos (sólo en este equipo, por archivo) ---------- */

  async leerRespaldos(): Promise<Respaldo[]> { return (await this.local.get<Respaldo[]>(`respaldos|${this.estado.nombre}`)) ?? []; }

  /** Guarda una copia del archivo (sin candado) si cambió desde la última */
  async respaldar(motivo: string, texto?: string) {
    const { doc, nombre, usuario } = this.estado;
    if (!nombre) return;
    const t = sinCandado(texto ?? (doc ? toMD(doc) : ''));
    if (!t.trim()) return;
    const lista = await this.leerRespaldos(), h = hashTxt(t);
    if (lista.length && lista[0].hash === h) return;
    lista.unshift({ fecha: new Date().toISOString(), motivo, texto: t, hash: h, usuario, n: parseMD(t).actividades.length });
    lista.splice(MAX_RESPALDOS);
    await this.local.set(`respaldos|${nombre}`, lista);
    this.ultimoRespaldoT = Date.now();
  }

  compararRespaldo(r: Respaldo) { return this.estado.doc ? compararRespaldo(this.estado.doc, parseMD(r.texto)) : null; }

  /** Restaura un respaldo: pide confirmación, toma el archivo si hace falta y deja todo anotado en la bitácora */
  async restaurar(r: Respaldo): Promise<boolean> {
    const rd = parseMD(r.texto);
    if ((rd.meta.version || 0) > VERSION_MDEXA) { this.ui.avisar(tr('Este respaldo es de una versión más nueva de MDexa.')); return false; }
    const cuando = fmtHora(r.fecha);
    if (!(await this.ui.confirmar(tr('¿Restaurar el respaldo del {f}?\n\nLas actividades y la meta regresarán a como estaban en ese momento. Las notas y la bitácora actuales se conservan, y antes se guarda un respaldo de la versión actual.', { f: cuando })))) return false;
    if (this.estado.modo !== 'edicion') { await this.tomar(); if (this.getSnapshot().modo !== 'edicion') return false; }
    await this.respaldar('Antes de restaurar');
    const doc = restaurarRespaldo(this.estado.doc!, r, rd, this.estado.usuario, cuando);
    this.set({ doc });
    this.guardar(true);
    this.ui.avisar(tr('Respaldo restaurado'));
    return true;
  }

  /** Espera a que terminen las escrituras pendientes (útil en pruebas y al cerrar) */
  esperar() { return this.cola; }
}
