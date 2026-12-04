/**
 * Contrato entre la app (renderer) y la versión de escritorio (Electron): el preload lo expone en
 * `window.mdexaEscritorio`. Sólo tipos; no lleva lógica.
 */
export interface ArchivoEscritorio { nombre: string; texto: string }

/** Origen del Portafolio: el id es opaco (el proceso principal guarda id -> ruta; la página nunca ve rutas) */
export interface OrigenEscritorio { id: string; tipo: 'archivo' | 'carpeta'; nombre: string }
export interface ProyectoEscritorio { ref: string; origen: string; nombre: string; texto: string; modificado: number }
export type EstadoOrigenEscritorio = 'ok' | 'permiso' | 'falta';

export interface ApiEscritorio {
  /** 'darwin' | 'win32' | 'linux' */
  plataforma: string;
  /** Muestra el selector de archivos del sistema (null si se cancela) */
  abrir(): Promise<ArchivoEscritorio | null>;
  /** Último archivo abierto (si todavía existe) */
  abrirUltimo(): Promise<ArchivoEscritorio | null>;
  releer(): Promise<ArchivoEscritorio | null>;
  /** Reemplaza el contenido del archivo abierto (escritura atómica) */
  escribir(texto: string): Promise<void>;
  /** "Guardar como": crea el archivo, lo deja como el abierto y devuelve su nombre (null si se cancela) */
  crear(nombreSugerido: string, texto: string): Promise<string | null>;
  imagen: {
    guardar(ruta: string, datos: ArrayBuffer): Promise<void>;
    leer(ruta: string): Promise<ArrayBuffer | null>;
    borrar(ruta: string): Promise<void>;
  };
  /** Portafolio (sólo lectura): orígenes elegidos en diálogos del sistema, referidos siempre por id opaco */
  portafolio: {
    agregarArchivos(): Promise<OrigenEscritorio[] | null>;
    agregarCarpeta(): Promise<OrigenEscritorio | null>;
    quitar(id: string): Promise<void>;
    /** Carpeta: sus .md (sin recursión) que parezcan de MDexa; archivo: ese archivo. Un id desconocido da 'falta' y nada. */
    leer(id: string): Promise<{ estado: EstadoOrigenEscritorio; proyectos: ProyectoEscritorio[] }>;
    /** Fecha de modificación (ms) por ref, sin leer el contenido; omite lo que no se pueda consultar */
    modificados(refs: string[]): Promise<Record<string, number>>;
    /** Hace que el proyecto con ese ref sea el archivo abierto normal (releer/escribir/imágenes); null si falta o no es válido */
    abrir(ref: string): Promise<ArchivoEscritorio | null>;
    /** Lee ESE archivo ahora (con su fecha); null si el ref es desconocido/inválido o el archivo falta */
    releer(ref: string): Promise<ProyectoEscritorio | null>;
    /** Reemplaza el contenido de ese archivo (escritura atómica); lanza si el ref no es válido o el archivo no existe */
    escribir(ref: string, texto: string): Promise<void>;
    /** Rutas completas de esos orígenes (id -> ruta): sólo para escribirlas en el archivo de portafolio que la persona decide exportar */
    pistas(ids: string[]): Promise<Record<string, string>>;
    /**
     * Importar un portafolio: abre un selector del sistema (archivo o carpeta) posicionado en `pista` si es una ruta absoluta
     * válida (la página no concede acceso con ella: sólo cuenta lo que la persona elige) y comprueba que el nombre coincida.
     * null si se cancela; `elegido` (el nombre) si lo elegido no coincide y entonces no se registra nada.
     */
    reconectar(o: { tipo: 'archivo' | 'carpeta'; nombre: string; pista?: string }): Promise<{ origen?: OrigenEscritorio; elegido?: string } | null>;
    /**
     * Crea un .md NUEVO (nunca sobrescribe): dentro de la carpeta de ese origen (`carpeta` = id de un origen carpeta) o, si es null,
     * donde la persona elija en el diálogo de guardar (y entonces se registra como origen archivo). `existe`: ya había un archivo así.
     */
    crear(nombreSugerido: string, texto: string, carpeta: string | null): Promise<{ origen?: OrigenEscritorio; nombre?: string; existe?: boolean } | null>;
    /**
     * Portafolio compartido (definición viva `<nombre>.mdexa-portafolio.json` en la carpeta compartida). La carpeta se elige en un diálogo del
     * sistema y se maneja por id opaco; las rutas de los orígenes son SIEMPRE relativas a ella y el proceso principal rechaza absolutas, `..`
     * y enlaces simbólicos que escapen. La página nunca manda ni recibe rutas del sistema.
     */
    compartido?: {
      elegirCarpeta(): Promise<{ dir: string; nombre: string; definiciones: string[] } | null>;
      definiciones(dir: string): Promise<string[]>;
      leer(dir: string, archivo: string): Promise<{ estado: 'ok'; texto: string; hash: string; modificado: number; tamano: number } | { estado: 'permiso' | 'falta' }>;
      sondear(dir: string, archivo: string): Promise<number | null>;
      resolver(dir: string, tipo: 'archivo' | 'carpeta', ruta: string): Promise<OrigenEscritorio | null>;
      rutaRelativa(dir: string, origen: string): Promise<string | null>;
      /** Escritura atómica condicionada: `esperado` null = sólo crear; si no, sólo si la huella actual coincide */
      escribir(dir: string, archivo: string, texto: string, esperado: string | null): Promise<{ ok: true; hash: string; modificado: number } | { ok: false; motivo: 'cambio' | 'existe' | 'permiso' | 'error'; aviso?: string }>;
      puedeEscribir(dir: string): Promise<boolean>;
    };
    /** Imágenes de ESE proyecto: sólo `<carpeta>-imagenes/<archivo>` junto a su .md (la ruta es relativa; nunca se manda una absoluta) */
    imagen: {
      guardar(ref: string, ruta: string, datos: ArrayBuffer): Promise<void>;
      leer(ref: string, ruta: string): Promise<ArrayBuffer | null>;
      borrar(ref: string, ruta: string): Promise<void>;
    };
  };
  /** Datos locales (qué has visto, respaldos, carpetas): archivos en la carpeta de datos de la aplicación */
  dato: { leer(clave: string): Promise<unknown>; guardar(clave: string, valor: unknown): Promise<void> };
  /** Personalización junto al .md abierto: el texto de mdexa-config.js y logo.png como data URL (null si no están) */
  marca(): Promise<{ config: string | null; logo: string | null }>;
  /**
   * La ventana se va a cerrar: el proceso principal espera (hasta unos segundos) a que la página termine de soltar los candados que tenga
   * (archivo abierto y proyectos del Portafolio). `cb` debe devolver una promesa que se cumple al terminar.
   */
  alCerrar?(cb: () => Promise<void>): void;
  /** Avisa cuando el archivo abierto cambió en disco (otra persona lo guardó). Devuelve la función para dejar de escuchar. */
  alCambiarArchivo(cb: () => void): () => void;
}
