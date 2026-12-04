/**
 * Portafolio: varios proyectos (cada uno es un .md) a la vez. Una persona tiene una lista de ORÍGENES por
 * computadora: archivos sueltos y/o carpetas (todos sus .md válidos, sin recursión; los nuevos entran solos).
 * Los ids son opacos: nunca una ruta. Etapa 1: sólo lectura (la escritura crecerá con un `escribir(ref, texto)`).
 */
export interface Origen {
  id: string; tipo: 'archivo' | 'carpeta'; nombre: string;
  /** Viene de un portafolio importado y todavía no se ha elegido en esta computadora (no hay handle ni ruta) */
  porReconectar?: boolean;
  /** Portafolio compartido: ruta RELATIVA a la carpeta de la definición (`.` = la propia carpeta). Sin ella el origen es local. */
  rutaRel?: string;
  /** Sólo con `porReconectar`: ruta de la computadora de origen, para abrir el selector en ese lugar (escritorio) */
  pista?: string;
}
export interface Portafolio {
  id: string; nombre: string; origenes: Origen[];
  /** Color elegido por la persona para un proyecto (ref → índice de la paleta). Sólo en este equipo (junto a la lista de
   *  portafolios; nunca en el .md); lo que no está aquí usa el color automático. Se limpia al quitar el origen. */
  colores?: Record<string, number>;
  /** Refs de proyectos archivados: se ocultan del Resumen, las vistas, las alertas, los reportes y el selector sin quitarse del
   *  portafolio. Sólo en este equipo y por ref (nunca por nombre ni en el .md); un portafolio guardado sin este campo no tiene nada archivado. */
  archivados?: string[];
  /** Portafolio COMPARTIDO: enlazado a una definición viva (`<nombre>.mdexa-portafolio.json`) en la carpeta compartida del equipo. El vínculo
   *  y todo esto viven sólo en este equipo; en la definición no viaja nada personal. */
  compartido?: VinculoCompartido;
  /** Colores sugeridos por el equipo (ref → índice), tomados de la definición; el color propio (`colores`) los tapa */
  coloresEquipo?: Record<string, number>;
}
/** Vínculo local de un portafolio con su definición compartida */
export interface VinculoCompartido {
  /** Id (opaco, local) de la carpeta compartida registrada en este equipo */
  dir: string;
  /** Nombre del archivo de definición dentro de esa carpeta */
  archivo: string;
  /** Lo último que se leyó de la definición: huella del contenido (para la fusión optimista), fecha, revisión y la definición misma (la base de la fusión) */
  hash?: string; modificado?: number; revision?: number;
  base?: { nombre: string; revision: number; origenes: { tipo: 'archivo' | 'carpeta'; nombre: string; ruta: string; colores?: Record<string, number> }[] };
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
  /** Portafolio compartido vivo (si falta, no se ofrece) */
  compartido?: AlmacenCompartido;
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

/** Lo que la capa de almacenamiento sabe hacer con una carpeta compartida (portafolio vivo). Las rutas que recibe ya vienen validadas por el core, pero cada implementación vuelve a validarlas. */
export type EstadoDefinicion = 'ok' | 'permiso' | 'falta';
export type ResultadoEscrituraDef = { ok: true; hash: string; modificado: number } | { ok: false; motivo: 'cambio' | 'existe' | 'permiso' | 'error'; aviso?: string };
export interface AlmacenCompartido {
  /** Diálogo del sistema para elegir la carpeta compartida (con permiso de escritura si se puede). Devuelve su id local y las definiciones que contiene. null si se cancela. */
  elegirCarpeta(): Promise<{ dir: string; nombre: string; definiciones: string[] } | null>;
  /** Vuelve a listar las definiciones de la carpeta (nunca lanza) */
  definiciones(dir: string): Promise<string[]>;
  /** Lee la definición (con su huella). Nunca lanza. */
  leerDefinicion(dir: string, archivo: string): Promise<{ estado: EstadoDefinicion; texto?: string; hash?: string; modificado?: number; tamano?: number }>;
  /** Fecha de modificación de la definición, sin leerla (barato en red); null si no se puede consultar */
  sondear(dir: string, archivo: string): Promise<number | null>;
  /** Resuelve una ruta relativa dentro de la carpeta compartida y la registra como origen de este equipo; null si no existe, no es del tipo pedido o se sale de la carpeta */
  resolver(dir: string, tipo: 'archivo' | 'carpeta', ruta: string): Promise<Origen | null>;
  /** Ruta relativa de un origen de este equipo respecto de la carpeta compartida; null si queda fuera */
  rutaRelativa(dir: string, origenId: string): Promise<string | null>;
  /** Escritura atómica condicionada: con `hashEsperado` null crea (no pisa); si no, sólo escribe si el contenido actual sigue teniendo esa huella ('cambio' si no) */
  escribirDefinicion(dir: string, archivo: string, texto: string, hashEsperado: string | null): Promise<ResultadoEscrituraDef>;
  /** ¿Se puede escribir en la carpeta/definición? `pedir` (desde un clic) solicita el permiso. */
  puedeEscribir(dir: string, archivo: string | null, pedir: boolean): Promise<boolean>;
  /** Sube el permiso de lectura de la carpeta compartida (un solo diálogo cubre todo lo que contiene). Desde un clic. */
  pedirPermiso(dir: string): Promise<boolean>;
}

export const CLAVE_PORTAFOLIOS = 'portafolios';
