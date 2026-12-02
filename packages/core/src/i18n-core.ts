/** Traducciones al inglés (core); la clave es el texto en español. Ver i18n.ts */
export const EN_CORE: Record<string, string> = {
  // Resumen de la meta (lista.ts)
  'Meta cumplida': 'Goal achieved', 'Todas las actividades se terminaron.': 'All activities are finished.',
  'Meta vencida': 'Goal overdue', 'La meta terminó hace {d} con {p}% terminado.': 'The goal ended {d} ago with {p}% finished.',
  'Aún no inicia': 'Not started yet', 'Inicia en {d}.': 'Starts in {d}.',
  'Al día': 'On track', 'Avance ({a}%) igual o mayor al tiempo transcurrido ({t}%).': 'Progress ({a}%) equal to or ahead of elapsed time ({t}%).',
  'Ligeramente atrasado': 'Slightly behind', 'Atrasado': 'Behind', 'Avance {a}% contra {t}% del tiempo.': 'Progress {a}% against {t}% of the time.',
  'El hito «{h}» es de {n}': 'The milestone “{h}” belongs to {n}', 'hito {h}': 'milestone {h}',
  // Hitos
  '{s}{n} {n|día|días}': '{s}{n} {n|day|days}', 'Recorrido {v} ({d})': 'Moved {v} ({d})', '{n} {n|vez|veces}': '{n} {n|time|times}',
  'Escribe el nombre del hito.': 'Enter the milestone name.', 'Elige la fecha objetivo del hito.': 'Choose the milestone target date.',
  'Elige al menos un negocio.': 'Choose at least one business.', 'Ya existe un hito llamado «{n}».': 'A milestone called “{n}” already exists.',
  'No puede depender de «{n}»: ese hito ya depende de éste.': 'It cannot depend on “{n}”: that milestone already depends on this one.',
  'Marcado como cumplido el {f}': 'Marked as achieved on {f}', 'Todas sus actividades terminaron': 'All its activities are finished',
  'Hace {d} que debía cumplirse': 'It was due {d} ago', 'Espera a «{n}», que está vencido': 'Waiting for “{n}”, which is overdue',
  '«{n}», del que depende, está programado después': '“{n}”, which it depends on, is scheduled later',
  '{n} {n|actividad termina|actividades terminan} después de la fecha': '{n} {n|activity ends|activities end} after the date',
  'Es hoy': 'It is today', 'Faltan {d}': '{d} left',
  'hoy': 'today', 'mañana': 'tomorrow', 'ayer': 'yesterday', 'en {n} días': 'in {n} days', 'hace {n} días': '{n} days ago',
  'inicia {c}': 'starts {c}', 'terminó {c}': 'ended {c}', 'termina hoy': 'ends today', 'queda 1 día': '1 day left', 'quedan {n} días': '{n} days left',
  // Importar CSV
  'fecha no reconocida: "{v}"': 'unrecognized date: "{v}"', 'fecha inválida: "{v}"': 'invalid date: "{v}"',
  'falta el negocio': 'business is missing', 'falta la actividad': 'activity is missing',
  'tamaño "{v}" no válido': 'invalid size "{v}"', 'prioridad "{v}" no válida': 'invalid priority "{v}"',
  '"{v}" no es una repetición válida': '"{v}" is not a valid repeat', 'el fin es antes del inicio: se igualó al inicio': 'the end is before the start: set equal to the start',
  'estado "{v}" no reconocido: quedará en Backlog': 'unrecognized status "{v}": it will be Backlog',
  'no existe el hito "{v}"': 'milestone "{v}" does not exist', 'el hito "{v}" no incluye el negocio {n}': 'milestone "{v}" does not include the business {n}',
  // Avisos
  'Escribe la categoría, por ejemplo Vacaciones o Guardias.': 'Enter the category, for example Vacations or On-call.',
  'Escribe el aviso.': 'Enter the notice.', 'La fecha «hasta» no puede ser anterior a «desde».': 'The “to” date cannot be earlier than “from”.',
  'Ese aviso ya no existe.': 'That notice no longer exists.', 'desde {f}': 'from {f}', 'hasta {f}': 'until {f}',
  // Deshacer y escritura de notas (sesion.ts)
  'el cambio en los avisos': 'the change in notices',
  '{n} {n|agregada|agregadas}': '{n} {n|added|added}', '{n} {n|eliminada|eliminadas}': '{n} {n|deleted|deleted}', '{n} {n|cambiada|cambiadas}': '{n} {n|changed|changed}',
  'Abre un archivo primero.': 'Open a file first.',
  'El archivo es de una versión más nueva de MDexa{v}; actualiza tu HTML para agregar notas.': 'The file is from a newer version of MDexa{v}; update your HTML to add notes.',
  'Se guarda en el archivo al momento.': 'It is saved to the file instantly.',
  'Este navegador no puede escribir el archivo compartido; usa Chrome o Edge.': 'This browser cannot write the shared file; use Chrome or Edge.',
  '{u} está editando el archivo; podrás agregar notas cuando lo suelte.': '{u} is editing the file; you will be able to add notes once they release it.',
  'Se guarda directo en el archivo compartido; no necesitas tomarlo.': 'It is saved straight to the shared file; you do not need to take it.',
  // Bitácora
  'Creó': 'Created', 'Eliminó': 'Deleted', 'Cambió la meta': 'Changed the goal', 'Restauró un respaldo': 'Restored a backup',
  'Creó el sprint': 'Created the sprint', 'Recuperó': 'Recovered', 'Imagen': 'Image', 'Aviso': 'Notice',
  'Actividad #{n}': 'Activity #{n}', '(meta del proyecto)': '(project goal)',
};
