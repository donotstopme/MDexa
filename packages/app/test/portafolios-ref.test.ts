import { describe, expect, it } from 'vitest';
import type { AlmacenPortafolios } from '../src/almacenamiento/portafolios';
import { almacenDeRef } from '../src/almacenamiento/portafolios-ref';

function falso(permiso = true) {
  const disco: Record<string, string> = { 'c/a.md': 'uno' }, calls: string[] = [];
  const a = {
    disponible: () => true,
    releer: async (ref: string) => (disco[ref] === undefined ? null : { ref, origen: 'c', nombre: 'a.md', texto: disco[ref], modificado: 1 }),
    escribir: async (ref: string, t: string) => { calls.push('escribir'); if (!permiso) throw Object.assign(new Error('sin permiso'), { name: 'NotAllowedError' }); if (disco[ref] === undefined) throw new Error('no existe'); disco[ref] = t; },
    permisoEscritura: async () => { calls.push('permiso'); return permiso; },
  } as unknown as AlmacenPortafolios;
  return { a, disco, calls };
}

describe('almacenDeRef', () => {
  it('abrir/releer devuelven ese archivo; null si falta o el almacén lanza', async () => {
    const { a, disco } = falso();
    const s = almacenDeRef(a, 'c/a.md', 'a.md');
    expect(await s.abrir()).toEqual({ nombre: 'a.md', texto: 'uno' });
    disco['c/a.md'] = 'dos'; expect((await s.releer())?.texto).toBe('dos');
    expect(await almacenDeRef(a, 'c/x.md', 'x.md').releer()).toBeNull();
    expect(await almacenDeRef({ ...a, releer: async () => { throw new Error('x'); } } as never, 'c/a.md', 'a.md').releer()).toBeNull();
  });
  it('escribe, propaga errores y delega el permiso', async () => {
    const { a, disco, calls } = falso();
    const s = almacenDeRef(a, 'c/a.md', 'a.md');
    expect(s.puedeEscribir()).toBe(true); await s.escribir('nuevo'); expect(disco['c/a.md']).toBe('nuevo');
    expect(await s.permisoEscritura()).toBe(true); expect(calls).toContain('permiso');
    const n = falso(false);
    await expect(almacenDeRef(n.a, 'c/a.md', 'a.md').escribir('x')).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(await almacenDeRef(n.a, 'c/a.md', 'a.md').permisoEscritura()).toBe(false);
    expect(almacenDeRef({ ...a, disponible: () => false } as never, 'r', 'n').puedeEscribir()).toBe(false);
  });
  it('crear da null e imágenes no están disponibles (y no fallan)', async () => {
    const s = almacenDeRef(falso().a, 'c/a.md', 'a.md');
    expect(await s.crear('n', 't')).toBeNull(); expect(s.imagenesDisponibles()).toBe(false);
    expect(await s.imagenesAcceso()).toBe(false); expect((await s.pedirCarpeta()).ok).toBe(false);
    expect(await s.urlImagen('x/y')).toBeNull(); await s.guardarImagen('x/y', new Blob()); await s.borrarImagen('x/y'); s.liberarImagenes();
    expect(s.alCambiar).toBeUndefined();
  });
  it('con imágenes en el almacén de portafolios: cada operación va con el ref de SU proyecto', async () => {
    const llamadas: string[] = [];
    const a = { ...falso().a, imagenes: {
      disponible: (r: string) => { llamadas.push('disp ' + r); return true; }, acceso: async (r: string) => { llamadas.push('acc ' + r); return r === 'c/a.md'; },
      pedirCarpeta: async (r: string) => { llamadas.push('pedir ' + r); return { ok: true }; },
      guardar: async (r: string, ru: string) => { llamadas.push(`guardar ${r} ${ru}`); }, url: async (r: string, ru: string) => { llamadas.push(`url ${r} ${ru}`); return 'blob:x'; },
      borrar: async (r: string, ru: string) => { llamadas.push(`borrar ${r} ${ru}`); }, liberar: (r?: string) => { llamadas.push('liberar ' + r); },
    } } as unknown as AlmacenPortafolios;
    const s = almacenDeRef(a, 'c/a.md', 'a.md'), o = almacenDeRef(a, 'c/b.md', 'b.md');
    expect(s.imagenesDisponibles()).toBe(true); expect(await s.imagenesAcceso()).toBe(true); expect(await o.imagenesAcceso()).toBe(false);
    expect((await o.pedirCarpeta()).ok).toBe(true);
    await s.guardarImagen('a-imagenes/1.png', new Blob()); expect(await s.urlImagen('a-imagenes/1.png')).toBe('blob:x'); await s.borrarImagen('a-imagenes/1.png'); s.liberarImagenes();
    expect(llamadas).toEqual(['disp c/a.md', 'acc c/a.md', 'acc c/b.md', 'pedir c/b.md', 'guardar c/a.md a-imagenes/1.png', 'url c/a.md a-imagenes/1.png', 'borrar c/a.md a-imagenes/1.png', 'liberar c/a.md']);
  });
});
