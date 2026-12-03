/**
 * Portafolio: varios proyectos (cada uno es un .md) a la vez. Una persona tiene una lista de ORÍGENES por
 * computadora: archivos sueltos y/o carpetas (todos sus .md válidos, sin recursión; los nuevos entran solos).
 * Los ids son opacos: nunca una ruta. Etapa 1: sólo lectura (la escritura crecerá con un `escribir(ref, texto)`).
 */
export interface Origen {
  id: string; tipo: 'archivo' | 'carpeta'; nombre: string;
  /** Viene de un portafolio importado y todavía no se ha elegido en esta computadora (no hay handle ni ruta) */
  porReconectar?: boolean;
  /** Sólo con `porReconectar`: ruta de la computadora de origen, para abrir el selector en ese lugar (escritorio) */
  pista?: string;
}
export interface Portafolio {
  id: string; nombre: string; origenes: Origen[];
  /** Color elegido por la persona para un proyecto (ref → índice de la paleta). Sólo en este equipo (junto a la lista de
   *  portafolios; nunca en el .md); lo que no está aquí usa el color automático. Se limpia al quitar el origen. */
  colores?: Record<string, number>;
}
export interface ProyectoLeido {
  /** Estable por archivo: el id del origen (archivo) o `id/nombre` (archivo dentro de carpeta) */
  ref: string;
  origen: string;
  /** Nombre de archivo */
  nombre: string;
  texto: string;
  /** Fecha de modificación, ms */
  modificado: number;
}
/** 'permiso': hay que reconfirmar con pedirPermiso (clic); 'falta': ya no existe o no se alcanza (red caída);
 *  'reconectar': viene de un portafolio importado y hay que elegirlo en esta computadora */
export type EstadoOrigen = 'ok' | 'permiso' | 'falta' | 'reconectar';

/** Imágenes de UN proyecto (por ref): viven en `<archivo>-imagenes/` junto a su .md. Las rutas son relativas (`carpeta/archivo`). */
export interface ImagenesPortafolio {
  disponible(ref: string): boolean;
  /** ¿Ya hay permiso de lectura y escritura sobre la carpeta de ese proyecto? */
  acceso(ref: string): Promise<boolean>;
  /** Pide el acceso (desde un clic); el aviso explica por qué no se pudo */
  pedirCarpeta(ref: string): Promise<{ ok: boolean; aviso?: string }>;
  guardar(ref: string, ruta: string, datos: Blob): Promise<void>;
  url(ref: string, ruta: string): Promise<string | null>;
  borrar(ref: string, ruta: string): Promise<void>;
  /** Libera las URL creadas (de ese proyecto, o de todos) */
  liberar(ref?: string): void;
}

/** Un proyecto nuevo: un .md que no existía, en la carpeta de un origen (`carpeta`) o donde la persona elija (null) */
export interface PeticionProyectoNuevo { nombre: string; texto: string; carpeta: string | null }
export interface ResultadoProyectoNuevo {
  /** Origen nuevo (archivo) si se creó fuera de una carpeta del portafolio */
  origen?: Origen; nombre?: string;
  /** Ya había un archivo con ese nombre: no se tocó */
  existe?: boolean; aviso?: string;
}

export interface AlmacenPortafolios {
  /** Imágenes por proyecto (si falta, el Portafolio no las ofrece) */
  imagenes?: ImagenesPortafolio;
  disponible(): boolean;
  /** Los portafolios guardados en este equipo (nombres y composición) */
  listar(): Promise<Portafolio[]>;
  guardar(ps: Portafolio[]): Promise<void>;
  /** Diálogo para elegir uno o varios .md (null si se cancela) */
  agregarArchivos(): Promise<Origen[] | null>;
  /** Diálogo para elegir una carpeta (null si se cancela) */
  agregarCarpeta(): Promise<Origen | null>;
  quitarOrigen(id: string): Promise<void>;
  /** Nunca lanza. En carpeta: los .md de esa carpeta que parezcan de MDexa */
  leer(origen: string): Promise<{ estado: EstadoOrigen; proyectos: ProyectoLeido[] }>;
  /** Fecha de modificación por ref SIN leer el contenido (barato en red); omite lo que no se pueda consultar */
  modificados(refs: string[]): Promise<Record<string, number>>;
  /** Navegador: debe llamarse desde un clic. Escritorio: true si el origen se puede leer. */
  pedirPermiso(origen: string): Promise<boolean>;
  /** Lee ESE archivo ahora, con su fecha (null si falta, el ref no es válido o no hay permiso). Nunca lanza. */
  releer(ref: string): Promise<ProyectoLeido | null>;
  /** Reemplaza el contenido de ese archivo. Lanza un Error claro si no hay permiso (`name === 'NotAllowedError'` en el navegador) o no existe. */
  escribir(ref: string, texto: string): Promise<void>;
  /** Rutas completas de los orígenes (sólo escritorio): se usan únicamente si la persona decide incluirlas al exportar un portafolio */
  pistas?(ids: string[]): Promise<Record<string, string>>;
  /**
   * Importar: elige en ESTA computadora el archivo o carpeta que corresponde a un origen de un portafolio compartido (desde un clic).
   * Comprueba que el nombre coincida (`aviso` si no) y devuelve el origen ya registrado; null si se cancela.
   */
  reconectar?(o: { tipo: 'archivo' | 'carpeta'; nombre: string; pista?: string }): Promise<{ origen?: Origen; aviso?: string } | null>;
  /** Crea un proyecto (.md) NUEVO sin pisar nunca uno existente; null si se cancela. Lanza Error claro si no se pudo. */
  crearProyecto?(p: PeticionProyectoNuevo): Promise<ResultadoProyectoNuevo | null>;
  /** Navegador: pide permiso de escritura (llamar desde un clic). Escritorio: true si se puede escribir. Nunca lanza. */
  permisoEscritura(ref: string): Promise<boolean>;
}

export const CLAVE_PORTAFOLIOS = 'portafolios';
