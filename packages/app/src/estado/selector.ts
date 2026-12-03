import { candadoDe, type AbiertoSel, type Documento, type EntradaSelector, type OrigenGuardado, type PortafolioSel, type RecienteSel } from '@mdexa/core';
import type { EditorPortafolio } from './editorPortafolio';
import type { EstadoPortafolios, StorePortafolios } from './portafolio';

export const CLAVE_ORIGEN = 'mdexa.origenPortafolio';

/** De qué portafolio abriste el proyecto actual (para las migas de la cabecera) */
export const leerOrigen = (): OrigenGuardado | null => {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE_ORIGEN) || 'null') as Partial<OrigenGuardado> | null;
    return o && typeof o.portafolio === 'string' && typeof o.ref === 'string' && typeof o.archivo === 'string' ? { portafolio: o.portafolio, nombre: String(o.nombre ?? ''), ref: o.ref, archivo: o.archivo } : null;
  } catch { return null; }
};
export const guardarOrigen = (o: OrigenGuardado | null) => { try { if (o) localStorage.setItem(CLAVE_ORIGEN, JSON.stringify(o)); else localStorage.removeItem(CLAVE_ORIGEN); } catch { /* sin almacenamiento local */ } };

const sinExt = (n: string) => n.replace(/\.md$/i, '');

/** Arma lo que necesita `construirSelector` con lo que la app ya tiene (nada se vuelve a leer aquí) */
export function entradaSelector(o: {
  pf: EstadoPortafolios; store: StorePortafolios; editor: EditorPortafolio; usuario: string; ahora: number;
  recientes: RecienteSel[]; abierto: AbiertoSel | null; docAbierto: Documento | null; enPortafolio: boolean; origen: OrigenGuardado | null;
}): EntradaSelector {
  const portafolios: PortafolioSel[] = o.pf.portafolios.map(p => {
    const v = o.store.vistaDe(p);
    return {
      id: p.id, nombre: p.nombre, sinLeer: v.sinLeer,
      origenes: v.origenes.map(x => ({ id: x.origen.id, nombre: x.origen.nombre, tipo: x.origen.tipo, estado: x.estado })),
      proyectos: v.proyectos.map(y => {
        // el proyecto que tienes abierto trae el candado más fresco; los demás, lo último leído
        const esElAbierto = !!o.abierto && !!o.docAbierto && y.archivo === o.abierto.archivo && y.nombre === (o.abierto.proyecto.trim() || sinExt(o.abierto.archivo));
        const doc = esElAbierto ? o.docAbierto : (o.editor.docDe(y.ref) ?? y.doc);
        return { ref: y.ref, nombre: y.nombre, archivo: y.archivo, error: !y.doc, candado: candadoDe(doc?.candado, o.usuario, o.ahora) };
      }),
    };
  });
  return { portafolios, recientes: o.recientes, abierto: o.abierto, enPortafolio: o.enPortafolio ? o.pf.activoId : '', origen: o.origen, listo: o.pf.listo };
}
