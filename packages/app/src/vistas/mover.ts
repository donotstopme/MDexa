import { t } from '../estado/idioma';
import { conEstado, EST, nomCorto, pendientesAlMover, type Actividad, type Documento, type Estado } from '@mdexa/core';
import type { Edicion } from './Lista';

/** Pregunta de confirmación cuando se mueve una actividad con dependencias sin terminar */
export function textoDeps(a: Actividad, pend: Actividad[], nuevo: Estado): string {
  return t('"{a}" depende de:\n\n{l}\n\n{n|Esa actividad aún no termina|Esas actividades aún no terminan}. ¿Pasarla a {e} de todos modos?',
    { a: nomCorto(a), l: pend.map(d => `• #${d.id} ${nomCorto(d)} (${t(EST(d))})`).join('\n'), n: pend.length, e: t(nuevo) });
}

/** Cambia el estado de una actividad; antes pide confirmar si hay dependencias sin terminar */
export function moverConAviso(doc: Documento, edicion: Edicion | undefined, id: number, nuevo: Estado): void {
  const a = doc.actividades.find(x => x.id === id);
  if (!a || EST(a) === nuevo || !edicion) return;
  const p = pendientesAlMover(doc.actividades, a, nuevo);
  if (p.length && !window.confirm(textoDeps(a, p, nuevo))) return;
  edicion.editar(d => ({ ...d, actividades: d.actividades.map(x => (x.id === id ? conEstado(x, nuevo) : x)) }));
}
