import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { crearAlmacenamientoWeb } from '../src/almacenamiento/web';
import type { Local } from '../src/almacenamiento/local';

const md = (p: string) => `# ${p}\n\n- Proyecto: ${p}\n- Meta inicio: 2026-01-01\n- Meta fin: 2026-02-01\n\n| ID | Negocio | Actividad | Tamaño | Prioridad | Responsable | Inicio | Fin | Estado | Terminada | Etiquetas |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
const manejador = (name: string, texto: string) => ({
  name, queryPermission: async () => 'granted', requestPermission: async () => 'granted', isSameEntry: async (o: { name?: string }) => o?.name === name,
  getFile: async () => new File([texto], name), createWritable: async () => ({ write: async () => {}, close: async () => {} }),
});
/** Local que no clona (los manejadores de archivo reales sí se pueden guardar en IndexedDB; aquí son objetos con funciones) */
const localSinClonar = (): Local => { const m = new Map<string, unknown>(); return { get: async <T,>(k: string) => (m.get(k) as T) ?? null, set: async (k, v) => { m.set(k, v); } }; };

describe('Archivos recientes (navegador)', () => {
  afterAll(() => { delete (globalThis as { window?: unknown }).window; });
  let siguiente = manejador('uno.md', md('Uno'));
  beforeEach(() => { (globalThis as unknown as { window: unknown }).window = { showOpenFilePicker: async () => [siguiente] }; });

  it('sin selector de archivos del navegador no hay lista de recientes', () => {
    (globalThis as unknown as { window: unknown }).window = {};
    expect(crearAlmacenamientoWeb(localSinClonar()).recientes).toBeUndefined();
  });

  it('abrir registra el archivo con su proyecto; el más reciente va primero y no se repite', async () => {
    const alm = crearAlmacenamientoWeb(localSinClonar());
    expect(await alm.recientes!()).toEqual([]);
    siguiente = manejador('uno.md', md('Uno')); await alm.abrir();
    siguiente = manejador('dos.md', md('Dos')); await alm.abrir();
    siguiente = manejador('uno.md', md('Uno')); await alm.abrir();
    const l = await alm.recientes!();
    expect(l.map(r => [r.nombre, r.proyecto, r.actual])).toEqual([['uno.md', 'Uno', true], ['dos.md', 'Dos', false]]);
  });

  it('abre un reciente, quita uno y limpia la lista', async () => {
    const alm = crearAlmacenamientoWeb(localSinClonar());
    siguiente = manejador('uno.md', md('Uno')); await alm.abrir();
    siguiente = manejador('dos.md', md('Dos')); await alm.abrir();
    const a = await alm.abrirReciente!(1);
    expect(a?.nombre).toBe('uno.md');
    expect((await alm.recientes!())[0]!.nombre).toBe('uno.md');
    await alm.quitarReciente!(0);
    expect((await alm.recientes!()).map(r => r.nombre)).toEqual(['dos.md']);
    await alm.limpiarRecientes!();
    expect(await alm.recientes!()).toEqual([]);
  });
});
