export type Estado = 'Backlog' | 'Planeado' | 'En progreso' | 'Terminado' | 'Cancelado';
export type Tamano = 'XS' | 'S' | 'M' | 'L' | 'XL';
export type Prioridad = 'Alta' | 'Media' | 'Baja';
export type Repite = 'dia' | 'semana' | 'quincena' | 'mes' | 'trimestre';
export type ColorEtiqueta = 'azul' | 'verde' | 'morado' | 'naranja' | 'rosa' | 'turquesa' | 'amarillo' | 'rojo' | 'gris';

export interface Subtarea { t: string; ok: boolean }

export interface Actividad {
  id: number;
  negocio: string;
  actividad: string;
  tamano: Tamano | '';
  prioridad: Prioridad | '';
  etiquetas: string[];
  depende: number[];
  repite: Repite | '';
  responsable: string;
  inicio: string;      // AAAA-MM-DD o ''
  fin: string;         // AAAA-MM-DD o ''
  estado: Estado;
  terminada: string;   // AAAA-MM-DD, sólo si estado === 'Terminado'
  subtareas?: Subtarea[];
  hito?: number;       // id del hito al que pertenece
}

/** Un hito (también funciona como fase) de uno o varios negocios; `cumplido` = fecha si se marcó a mano */
export interface Hito { id: number; nombre: string; fecha: string; negocios: string[]; cumplido: string; descripcion: string; color?: ColorEtiqueta;
  depende?: number[];          // hitos que deben cumplirse antes
  cambios?: CambioHito[];      // cada vez que se recorrió su fecha, de la más antigua a la más reciente
}
export interface CambioHito { cuando: string; autor: string; antes: string; despues: string }

export interface Meta {
  proyecto: string;
  inicio: string;
  fin: string;
  version: number;       // VERSION_MDEXA con que se guardó el archivo (0 si no la trae)
  versionTxt?: string;   // "1.34.1"
}

export interface Candado { usuario: string; desde: string; latido: string }
export interface Nota { act: number; fecha: string; autor: string; texto: string }
/** Nota global del equipo: categoría libre, fechas opcionales y marca de hecho */
export interface Aviso { id: number; categoria: string; texto: string; desde: string; hasta: string; autor: string; fecha: string; hecha: boolean }
export interface Imagen { act: number; fecha: string; autor: string; nombre: string; archivo: string }

export interface CampoBit { k: string; etq: string; antes: string; despues: string }
export interface EntradaBit {
  fecha: string;
  autor: string;
  act: number | null;
  accion: string;
  campos: CampoBit[];
  detalle: string;
  /** Sólo en el documento fusionado del Portafolio: de qué proyecto viene (nunca se guarda en el .md) */
  proyecto?: string;
}

/** Todo lo que vive en el .md */
export interface Documento {
  actividades: Actividad[];
  meta: Meta;
  candado: Candado | null;
  notas: Nota[];
  bitacora: EntradaBit[];
  /** Secciones `##` desconocidas, conservadas tal cual */
  extra: string[];
  /** nombre normalizado de etiqueta → color elegido a mano */
  coloresEtq: Record<string, ColorEtiqueta>;
  /** nombre del negocio (tal cual) → color elegido; sección `## Colores de negocios` (sin color elegido = sin color) */
  coloresNeg?: Record<string, ColorEtiqueta>;
  imagenes: Imagen[];
  hitos: Hito[];
  avisos: Aviso[];
}
