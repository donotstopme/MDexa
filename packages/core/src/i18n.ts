/**
 * Idiomas de la interfaz. El español es el idioma de origen: la clave de cada texto ES el texto en español,
 * así lo que aún no se traduce se sigue viendo bien. El inglés vive en `EN`.
 * Marcadores: `{n}` pone un valor; `{n|singular|plural}` elige según el valor (1 = singular).
 * El archivo .md nunca se traduce: estados, encabezados y claves se guardan siempre en español.
 */
export type Idioma = 'es' | 'en';
export const IDIOMAS: Record<Idioma, string> = { es: 'Español', en: 'English' };
export type Params = Record<string, string | number>;

/** Idioma que corresponde a la lista de preferencias del equipo (navigator.languages); español si no hay ninguna conocida */
export function detectarIdioma(preferidos: readonly string[] | undefined | null): Idioma {
  for (const l of preferidos ?? []) {
    const base = String(l).toLowerCase().split(/[-_]/)[0];
    if (base === 'es') return 'es';
    if (base === 'en') return 'en';
  }
  return 'es';
}

export function esIdioma(v: unknown): v is Idioma { return v === 'es' || v === 'en'; }

function aplicar(texto: string, p?: Params): string {
  if (!p) return texto;
  return texto.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (m, k: string, uno?: string, otros?: string) => {
    if (!(k in p)) return m;
    if (uno === undefined) return String(p[k]);
    return Number(p[k]) === 1 ? uno : otros ?? '';
  });
}

/** Traduce `clave` (texto en español) al idioma pedido */
export function traducir(idioma: Idioma, clave: string, p?: Params): string {
  return aplicar(idioma === 'en' ? (EN[clave] ?? clave) : clave, p);
}

const EN_BASE: Record<string, string> = {
  // Cabecera
  'Sin archivo abierto': 'No file open', 'cambiar': 'change', 'indicar tu nombre': 'enter your name',
  'Abrir .md': 'Open .md', 'Elegir otro archivo de proyecto': 'Choose another project file',
  'Refrescar': 'Refresh', 'Volver a leer el archivo para ver los cambios de otras personas': "Reload the file to see other people's changes",
  'Novedades': 'What’s new', '{n} {n|novedad|novedades} desde tu última visita': '{n} {n|update|updates} since your last visit',
  ' · te mencionaron una vez': ' · you were mentioned once', ' · te mencionaron {n} veces': ' · you were mentioned {n} times',
  'Avisos': 'Notices', '{n} {n|aviso|avisos} sin ver': '{n} unseen {n|notice|notices}', ' · te mencionan': ' · you are mentioned',
  'Notas del equipo: vacaciones, guardias y recordatorios': 'Team notes: vacations, on-call duty and reminders',
  'Bitácora': 'Activity log', 'Quién cambió qué y cuándo': 'Who changed what and when',
  'Hitos': 'Milestones', 'Fechas, avance y estado de los hitos y fases': 'Dates, progress and status of milestones and phases',
  'Reporte': 'Report', 'Avance del proyecto para ver, imprimir o descargar': 'Project progress to view, print or download',
  'Manual': 'Manual', 'Guía de uso con buscador': 'User guide with search',
  'Tema': 'Theme', 'Tema: {t}': 'Theme: {t}', '{d}. Clic para cambiar a {t}': '{d}. Click to switch to {t}',
  'Automático': 'Automatic', 'Sigue el tema de tu sistema': 'Follows your system theme',
  'Claro': 'Light', 'Siempre claro': 'Always light', 'Oscuro': 'Dark', 'Siempre oscuro': 'Always dark',
  'Pantalla completa': 'Full screen', 'Salir de pantalla completa': 'Exit full screen',
  'Tecla F o Esc': 'Press F or Esc', 'Ocupa todo el monitor · tecla F': 'Fills the whole screen · press F',
  'Más': 'More', 'Más opciones': 'More options', 'Archivo nuevo, sprint, importar, exportar, respaldos y atajos': 'New file, sprint, import, export, backups and shortcuts',
  'versión': 'version',
  'Idioma': 'Language', 'Idioma: {t}': 'Language: {t}', 'Clic para cambiar a {t}': 'Click to switch to {t}',
  // Estado del archivo
  'Último consultado: {n}': 'Last opened: {n}', 'Confirma el permiso para volver a leerlo': 'Confirm the permission to read it again',
  'El navegador pide confirmar el permiso para volver a leerlo.': 'The browser asks you to confirm the permission to read it again.',
  'Reabrir': 'Reopen', 'Abrir {n}': 'Open {n}',
  'Abre o crea un {n} para empezar': 'Open or create a {n} to start',
  '¿Primera vez? Consulta el {n}': 'First time? Read the {n}', 'manual de uso': 'user manual',
  'Solo lectura: versión más nueva': 'Read only: newer version', 'Archivo v{a} · tienes la v{b}': 'File v{a} · you have v{b}',
  'El archivo es de una versión más nueva de MDexa. Para no borrar información que esta versión no conoce, no se permite editar, comentar ni restaurar.': 'The file comes from a newer version of MDexa. To avoid erasing information this version does not know, editing, commenting and restoring are disabled.',
  'Solo lectura': 'Read only', 'Usa Chrome o Edge para editar': 'Use Chrome or Edge to edit',
  'Este navegador no puede bloquear ni escribir el archivo compartido; usa Chrome o Edge para trabajo en equipo.': 'This browser cannot lock or write the shared file; use Chrome or Edge for teamwork.',
  'Estás editando': 'You are editing', 'Guardado {h}': 'Saved {h}', 'Cada cambio se guarda al momento': 'Every change is saved instantly',
  'Nadie más puede editar hasta que sueltes el archivo. Cada cambio se guarda al momento.': 'Nobody else can edit until you release the file. Every change is saved instantly.',
  'Deshacer {t} (Ctrl+Z)': 'Undo {t} (Ctrl+Z)', 'Nada que deshacer': 'Nothing to undo', 'Deshacer': 'Undo',
  'Rehacer (Ctrl+Y)': 'Redo (Ctrl+Y)', 'Nada que rehacer': 'Nothing to redo', 'Rehacer': 'Redo',
  'Soltar archivo': 'Release file', 'Soltar': 'Release',
  'Tomado a tu nombre': 'Taken in your name', 'Desde {h}': 'Since {h}',
  'El archivo sigue tomado a tu nombre. Probablemente recargaste la página mientras editabas.': 'The file is still taken in your name. You probably reloaded the page while editing.',
  'Continuar editando': 'Keep editing',
  '{n} está editando': '{n} is editing', 'Desde {h} · activo {a}': 'Since {h} · active {a}',
  'Puedes ver, pero no editar. La vista se actualiza sola cada 15 segundos.': 'You can view but not edit. The view refreshes by itself every 15 seconds.',
  'Tomar para editar': 'Take to edit', '{n} tomó el archivo': '{n} took the file', 'Sin actividad desde {h}': 'No activity since {h}',
  'No tiene actividad: probablemente cerró sin soltarlo.': 'No activity: they probably closed it without releasing it.',
  'Tomar de todos modos': 'Take anyway',
  'Libre para editar': 'Free to edit', 'Nadie lo está editando': 'Nobody is editing it',
  'Solo lectura. La vista se actualiza sola cada 15 segundos.': 'Read only. The view refreshes by itself every 15 seconds.',
  'Editando': 'Editing', 'Tomado': 'Taken',
  'hace un momento': 'just now', 'hace {n} min': '{n} min ago', 'hace {n} h': '{n} h ago',
  'Estado y acciones': 'Status and actions', 'Estado del archivo y acciones': 'File status and actions', 'Nueva actividad': 'New activity', 'Volver arriba': 'Back to top', 'Pantalla': 'Screen', 'Abrir': 'Open', 'Sin cambios desde tu última visita': 'No changes since your last visit',
};

import { EN_FILTROS } from './i18n-filtros';
import { EN_FORMULARIOS } from './i18n-formularios';
import { EN_VENTANAS } from './i18n-ventanas';
import { EN_CORE } from './i18n-core';
import { EN_VISTAS } from './i18n-vistas';
import { EN_HTML } from './i18n-html';
import { EN_MANUAL } from './i18n-manual';
import { EN_REPORTES } from './i18n-reportes';
import { EN_PORTAFOLIO } from './i18n-portafolio';
/** Diccionario completo: base (cabecera y estado) + filtros/lista + otras vistas + textos de la barra de vistas, filtros y selección múltiple */
export const EN: Record<string, string> = { ...EN_BASE, ...EN_FILTROS, ...EN_VISTAS, ...EN_FORMULARIOS, ...EN_VENTANAS, ...EN_CORE, ...EN_HTML, ...EN_MANUAL, ...EN_REPORTES, ...EN_PORTAFOLIO };

/* Idioma con el que el core arma los mensajes que devuelve a la interfaz (rechazos, avisos, textos de recurrencia…).
   La app lo fija al arrancar y al cambiar de idioma; por defecto es español, que es lo que esperan las pruebas. */
let idiomaCore: Idioma = 'es';
export const fijarIdiomaCore = (i: Idioma): void => { idiomaCore = i; };
export const tr = (clave: string, p?: Params): string => traducir(idiomaCore, clave, p);
/** Configuración regional de fechas según el idioma con el que arma textos el core */
export const localeCore = (): string => (idiomaCore === 'en' ? 'en-US' : 'es-MX');
