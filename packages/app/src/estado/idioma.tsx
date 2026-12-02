import { useSyncExternalStore, type ReactNode } from 'react';
import { detectarIdioma, esIdioma, fijarIdiomaCore, traducir, type Idioma, type Params } from '@mdexa/core';

const CLAVE = 'mdexa.idioma';
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };

/** El guardado manda; si nunca se eligió, el idioma del equipo (navegador o sistema) */
function inicial(): Idioma {
  const g = leer();
  if (esIdioma(g)) return g;
  return detectarIdioma(typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]);
}

let actual: Idioma = inicial();
fijarIdiomaCore(actual);
const oyentes = new Set<() => void>();
const aplicarDoc = () => { if (typeof document !== 'undefined') document.documentElement.lang = actual; };
aplicarDoc();

export const idiomaActual = (): Idioma => actual;
export function cambiarIdioma(i: Idioma) {
  if (i === actual) return;
  actual = i; fijarIdiomaCore(i); aplicarDoc();
  try { localStorage.setItem(CLAVE, i); } catch { /* sin almacenamiento: vale para esta sesión */ }
  oyentes.forEach(f => f());
}

/** Traduce un texto en español al idioma actual (se puede usar fuera de componentes) */
export const t = (clave: string, p?: Params): string => traducir(actual, clave, p);

/** Como `t`, pero los valores pueden ser elementos (por ejemplo `<b>…</b>`) */
export function tx(clave: string, p: Record<string, ReactNode>): ReactNode[] {
  return traducir(actual, clave).split(/(\{\w+\})/).map((trozo, i) => {
    const m = /^\{(\w+)\}$/.exec(trozo);
    return m && m[1] in p ? <span key={i} style={{ display: 'contents' }}>{p[m[1]]}</span> : trozo;
  });
}

/** Suscribe el componente al idioma: se vuelve a pintar cuando cambia */
export function useIdioma(): Idioma {
  return useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f); }; }, () => actual, () => actual);
}
