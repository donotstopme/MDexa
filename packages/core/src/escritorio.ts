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
  };
  /** Datos locales (qué has visto, respaldos, carpetas): archivos en la carpeta de datos de la aplicación */
  dato: { leer(clave: string): Promise<unknown>; guardar(clave: string, valor: unknown): Promise<void> };
  /** Personalización junto al .md abierto: el texto de mdexa-config.js y logo.png como data URL (null si no están) */
  marca(): Promise<{ config: string | null; logo: string | null }>;
  /** Avisa cuando el archivo abierto cambió en disco (otra persona lo guardó). Devuelve la función para dejar de escuchar. */
  alCambiarArchivo(cb: () => void): () => void;
}
