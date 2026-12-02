import type { Almacenamiento, ArchivoAbierto } from './tipos';
import type { AlmacenPortafolios } from './portafolios';

/**
 * Un `Almacenamiento` ligado a UN proyecto del portafolio (por `ref`), para darle su propia `Sesion`.
 * Sin diálogos: abrir/releer devuelven siempre ese archivo; no crea archivos ni maneja imágenes.
 * `alCambiar` se omite: el almacén de portafolios no vigila archivos (la Sesion refresca por intervalo).
 */
export function almacenDeRef(almacenP: AlmacenPortafolios, ref: string, nombre: string): Almacenamiento {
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
    imagenesDisponibles: () => false,
    imagenesAcceso: async () => false,
    pedirCarpeta: async () => ({ ok: false }),
    guardarImagen: async () => {},
    urlImagen: async () => null,
    borrarImagen: async () => {},
    liberarImagenes: () => {},
  };
}
