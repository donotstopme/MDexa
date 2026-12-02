/**
 * Portafolio: varios proyectos (cada uno es un .md) a la vez. Una persona tiene una lista de ORÍGENES por
 * computadora: archivos sueltos y/o carpetas (todos sus .md válidos, sin recursión; los nuevos entran solos).
 * Los ids son opacos: nunca una ruta. Etapa 1: sólo lectura (la escritura crecerá con un `escribir(ref, texto)`).
 */
export interface Origen { id: string; tipo: 'archivo' | 'carpeta'; nombre: string }
export interface Portafolio { id: string; nombre: string; origenes: Origen[] }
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
/** 'permiso': hay que reconfirmar con pedirPermiso (clic); 'falta': ya no existe o no se alcanza (red caída) */
export type EstadoOrigen = 'ok' | 'permiso' | 'falta';

export interface AlmacenPortafolios {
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
  /** Navegador: pide permiso de escritura (llamar desde un clic). Escritorio: true si se puede escribir. Nunca lanza. */
  permisoEscritura(ref: string): Promise<boolean>;
}

export const CLAVE_PORTAFOLIOS = 'portafolios';
