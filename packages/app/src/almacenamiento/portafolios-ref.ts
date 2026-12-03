import type { Almacenamiento, ArchivoAbierto } from './tipos';
import type { AlmacenPortafolios } from './portafolios';

/**
 * Un `Almacenamiento` ligado a UN proyecto del portafolio (por `ref`), para darle su propia `Sesion`.
 * Sin diálogos: abrir/releer devuelven siempre ese archivo; no crea archivos. Las imágenes van a la carpeta de ese proyecto
 * (`AlmacenPortafolios.imagenes`, si existe).
 * `alCambiar` se omite: el almacén de portafolios no vigila archivos (la Sesion refresca por intervalo).
 */
export function almacenDeRef(almacenP: AlmacenPortafolios, ref: string, nombre: string): Almacenamiento {
  const im = almacenP.imagenes;
  const leer = async (): Promise<ArchivoAbierto | null> => {
    try { const p = await almacenP.releer(ref); return p ? { nombre: p.nombre || nombre, texto: p.texto } : null; } catch { return null; }
  };
  return {
    abrir: leer,
    releer: leer,
    abrirRef: async r => (r === ref ? leer() : null),
    puedeEscribir: () => almacenP.disponible(),
    async permisoEscritura() { try { return await almacenP.permisoEscritura(ref); } catch { return false; } },
    escribir: texto => almacenP.escribir(ref, texto),
    crear: async () => null,
    imagenesDisponibles: () => !!im?.disponible(ref),
    imagenesAcceso: async () => (im ? im.acceso(ref).catch(() => false) : false),
    pedirCarpeta: async () => (im ? im.pedirCarpeta(ref) : { ok: false }),
    guardarImagen: async (ruta, datos) => { await im?.guardar(ref, ruta, datos); },
    urlImagen: async ruta => (im ? im.url(ref, ruta).catch(() => null) : null),
    borrarImagen: async ruta => { await im?.borrar(ref, ruta); },
    liberarImagenes: () => im?.liberar(ref),
  };
}
