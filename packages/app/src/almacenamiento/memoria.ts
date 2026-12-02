import { tr } from '@mdexa/core';
import type { Almacenamiento, ArchivoAbierto } from './tipos';
import { viaInput } from './web';

/** Misma clave y forma que el HTML de un solo archivo: la última copia abierta o editada en este navegador */
export const CLAVE_ULTIMO = 'mdexa.ultimo';

/**
 * Almacenamiento para navegadores sin File System Access (Firefox, Safari): se abre con `<input type=file>` y se
 * edita una copia en memoria, sin candado ni escritura al archivo compartido. Cada cambio sólo actualiza la copia
 * guardada en `localStorage` (`mdexa.ultimo`); para compartirla se descarga el .md.
 */
export function crearAlmacenamientoMemoria(abrirArchivo: () => Promise<ArchivoAbierto | null> = viaInput): Almacenamiento {
  let nombre = '';
  const guardar = (texto: string) => {
    try { localStorage.setItem(CLAVE_ULTIMO, JSON.stringify({ nombre, texto, fecha: new Date().toISOString() })); } catch { /* sin espacio o sin localStorage: la copia sólo vive en esta pestaña */ }
  };
  return {
    copiaLocal: true,
    async abrir() {
      const a = await abrirArchivo();
      if (a) { nombre = a.nombre; guardar(a.texto); }
      return a;
    },
    async reabrirUltimo() {
      try {
        const u = JSON.parse(localStorage.getItem(CLAVE_ULTIMO) || 'null') as { nombre?: string; texto?: string } | null;
        if (!u || typeof u.texto !== 'string') return null;
        nombre = u.nombre || 'actividades.md';
        return { nombre, texto: u.texto, restaurado: true };
      } catch { return null; }
    },
    async releer() { return null; },
    puedeEscribir: () => true,
    permisoEscritura: async () => true,
    async escribir(texto) { guardar(texto); },
    async crear(nombreSugerido, texto) { nombre = nombreSugerido; guardar(texto); return nombre; },
    imagenesDisponibles: () => false,
    imagenesAcceso: async () => false,
    pedirCarpeta: async () => ({ ok: false, aviso: tr('Las imágenes necesitan Chrome o Edge y el archivo abierto desde una carpeta (no funciona con la copia del navegador).') }),
    async guardarImagen() { /* sin carpeta */ },
    urlImagen: async () => null,
    async borrarImagen() { /* sin carpeta */ },
    liberarImagenes() { /* nada que liberar */ },
  };
}
