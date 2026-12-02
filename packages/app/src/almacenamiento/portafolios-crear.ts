import { localEscritorio } from './escritorio';
import type { Local } from './local';
import type { AlmacenPortafolios } from './portafolios';
import { crearPortafoliosEscritorio } from './portafolios-escritorio';
import { crearPortafoliosWeb } from './portafolios-web';

/** Elige escritorio (si existe `window.mdexaEscritorio`) o web. `localWeb` es el almacén local del navegador. */
export function crearAlmacenPortafolios(localWeb: Local): AlmacenPortafolios {
  const api = typeof window !== 'undefined' ? window.mdexaEscritorio : undefined;
  return api ? crearPortafoliosEscritorio(api, localEscritorio(api)) : crearPortafoliosWeb(localWeb);
}
