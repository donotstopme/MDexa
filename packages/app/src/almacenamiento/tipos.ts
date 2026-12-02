/**
 * Capa de almacenamiento: la app sólo conoce esta interfaz. La versión web usa la File System
 * Access API; la de escritorio (Electron) usará `fs` con la misma forma.
 */
export interface ArchivoAbierto {
  nombre: string;
  texto: string;
  /** (Copia local) Viene de la copia guardada en este navegador, que puede no ser la más reciente */
  restaurado?: boolean;
}

export interface Almacenamiento {
  /**
   * Navegadores sin File System Access (Firefox, Safari): se edita una copia en memoria, sin candado ni escritura
   * al archivo compartido; `escribir` sólo guarda la copia del navegador y la persona descarga el .md.
   */
  copiaLocal?: boolean;
  /** Pide al usuario un .md y devuelve su contenido (null si cancela) */
  abrir(): Promise<ArchivoAbierto | null>;
  /** Vuelve a leer el archivo abierto (null si no hay uno o no se puede releer) */
  releer(): Promise<ArchivoAbierto | null>;
  /** ¿Este almacenamiento puede escribir el archivo abierto? (false en el respaldo por <input>) */
  puedeEscribir(): boolean;
  /** Pide permiso de escritura sobre el archivo abierto */
  permisoEscritura(): Promise<boolean>;
  /** Reemplaza el contenido del archivo abierto */
  escribir(texto: string): Promise<void>;
  /**
   * Crea un archivo nuevo con ese contenido y lo deja como el archivo abierto. Devuelve su nombre, o null si
   * no se pudo crear aquí (en el respaldo por <input> se descarga) o si se canceló.
   */
  crear(nombreSugerido: string, texto: string): Promise<string | null>;

  /* ---- Imágenes: viven en una carpeta junto al .md ---- */
  /** ¿Este almacenamiento puede guardar imágenes? (archivo abierto desde una carpeta, con acceso a carpetas) */
  imagenesDisponibles(): boolean;
  /** ¿Ya hay permiso de lectura y escritura sobre la carpeta del archivo? */
  imagenesAcceso(): Promise<boolean>;
  /** Pide (una vez por archivo) acceso a la carpeta donde está el .md; el aviso explica por qué no se pudo */
  pedirCarpeta(): Promise<{ ok: boolean; aviso?: string }>;
  guardarImagen(ruta: string, datos: Blob): Promise<void>;
  /** URL para mostrar la imagen, o null si no se encuentra */
  urlImagen(ruta: string): Promise<string | null>;
  borrarImagen(ruta: string): Promise<void>;
  /** Libera las URL creadas (al abrir otro archivo) */
  liberarImagenes(): void;

  /** El proyecto del portafolio con ese `ref` pasa a ser EL archivo abierto (null si falta o no hay permiso; en el navegador, llamar desde un clic) */
  abrirRef?(ref: string): Promise<ArchivoAbierto | null>;
  /** Reabre el último archivo al iniciar (en el navegador, sólo si aún tiene permiso para leerlo) */
  reabrirUltimo?(): Promise<ArchivoAbierto | null>;
  /** (Navegador) Nombre del último archivo, cuando hace falta un clic para volver a abrirlo */
  pendiente?(): Promise<string | null>;
  /** (Navegador) Pide permiso y abre el último archivo; debe llamarse desde un clic */
  abrirPendiente?(): Promise<ArchivoAbierto | null>;
  /** (Navegador) Archivos abiertos antes en este navegador; si falta, «Abrir» va directo al selector del sistema */
  recientes?(): Promise<{ nombre: string; proyecto: string; abierto: string; actual: boolean }[]>;
  /** (Navegador) Abre el reciente `i` (pide permiso; llamar desde un clic) */
  abrirReciente?(i: number): Promise<ArchivoAbierto | null>;
  quitarReciente?(i: number): Promise<void>;
  limpiarRecientes?(): Promise<void>;
  /** (Escritorio) Avisa cuando el archivo cambió en disco; devuelve la función para dejar de escuchar */
  alCambiar?(cb: () => void): () => void;
}
