import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Local } from '../src/almacenamiento/local';
import { crearPortafoliosWeb, manejadorDeRef } from '../src/almacenamiento/portafolios-web';
import { crearPortafoliosEscritorio } from '../src/almacenamiento/portafolios-escritorio';

const valido = (n: string) => `- Proyecto: ${n}\n\n| ID | Negocio | Actividad |\n|---|---|---|\n`;
// Local de prueba sin structuredClone (los handles reales sí se clonan en IndexedDB; aquí son dobles)
const localDoble = (): Local => { const m = new Map<string, unknown>(); return { get: async <T,>(k: string) => (m.get(k) as T) ?? null, set: async (k, v) => { m.set(k, v); } }; };
const archivo = (name: string, texto: string, permiso = 'granted') => ({
  kind: 'file' as const, name, queryPermission: async () => permiso, requestPermission: async () => 'granted',
  getFile: async () => ({ name, text: async () => texto, lastModified: 123 }) as unknown as File,
});
const carpeta = (name: string, hijos: ReturnType<typeof archivo>[], permiso = 'granted') => ({
  kind: 'directory' as const, name, queryPermission: async () => permiso, requestPermission: async () => 'granted',
  async *values() { for (const h of hijos) yield h; },
  getFileHandle: async (n: string) => { const h = hijos.find(x => x.name === n); if (!h) throw new Error('no'); return h; },
});

afterEach(() => vi.unstubAllGlobals());

describe('portafolios web', () => {
  it('disponible es false sin la API', () => {
    vi.stubGlobal('showOpenFilePicker', undefined);
    expect(crearPortafoliosWeb(localDoble()).disponible()).toBe(false);
  });
  it('carpeta: sólo .md válidos, refs y fechas; cancelar da null', async () => {
    const dir = carpeta('proy', [archivo('a.md', valido('A')), archivo('README.md', '# nada'), archivo('b.txt', valido('B'))]);
    vi.stubGlobal('showDirectoryPicker', vi.fn().mockResolvedValueOnce(dir).mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'AbortError' })));
    vi.stubGlobal('showOpenFilePicker', vi.fn());
    const a = crearPortafoliosWeb(localDoble());
    const o = (await a.agregarCarpeta())!;
    expect(o.tipo).toBe('carpeta'); expect(o.id).toBeTruthy();
    const r = await a.leer(o.id);
    expect(r.estado).toBe('ok'); expect(r.proyectos.map(p => p.ref)).toEqual([`${o.id}/a.md`]);
    expect(await a.modificados([`${o.id}/a.md`, `${o.id}/../x.md`, 'nada'])).toEqual({ [`${o.id}/a.md`]: 123 });
    expect(await a.agregarCarpeta()).toBeNull();
  });
  it('sin permiso da "permiso" y pedirPermiso lo reconfirma; origen desconocido da "falta"', async () => {
    const dir = carpeta('proy', [archivo('a.md', valido('A'))], 'prompt');
    vi.stubGlobal('showDirectoryPicker', async () => dir); vi.stubGlobal('showOpenFilePicker', vi.fn());
    const a = crearPortafoliosWeb(localDoble());
    const o = (await a.agregarCarpeta())!;
    expect((await a.leer(o.id)).estado).toBe('permiso');
    expect(await a.pedirPermiso(o.id)).toBe(true);
    expect(await a.leer('desconocido')).toEqual({ estado: 'falta', proyectos: [] });
  });
  it('archivos múltiples, quitar y abrir por ref', async () => {
    vi.stubGlobal('showOpenFilePicker', async () => [archivo('a.md', valido('A')), archivo('b.md', valido('B'))]); vi.stubGlobal('showDirectoryPicker', vi.fn());
    const l = localDoble(), a = crearPortafoliosWeb(l);
    const os = (await a.agregarArchivos())!;
    expect(os).toHaveLength(2);
    expect((await a.leer(os[0].id)).proyectos[0].ref).toBe(os[0].id);
    expect((await manejadorDeRef(l, os[1].id, true))?.name).toBe('b.md');
    await a.quitarOrigen(os[1].id);
    expect(await manejadorDeRef(l, os[1].id, true)).toBeNull();
  });
  it('guarda y lista portafolios', async () => {
    const a = crearPortafoliosWeb(localDoble());
    expect(await a.listar()).toEqual([]);
    await a.guardar([{ id: 'p', nombre: 'Mi', origenes: [] }]);
    expect((await a.listar())[0].nombre).toBe('Mi');
  });
});

describe('portafolios escritorio', () => {
  it('filtra no válidos y nunca lanza', async () => {
    const api = { portafolio: {
      leer: async (id: string) => { if (id === 'mal') throw new Error('x'); return { estado: 'ok', proyectos: [{ ref: 'a/1.md', origen: 'a', nombre: '1.md', texto: valido('1'), modificado: 1 }, { ref: 'a/2.md', origen: 'a', nombre: '2.md', texto: '# nada', modificado: 1 }] }; },
      modificados: async () => { throw new Error('x'); },
    } } as never;
    const a = crearPortafoliosEscritorio(api, localDoble());
    expect((await a.leer('a')).proyectos.map(p => p.ref)).toEqual(['a/1.md']);
    expect(await a.leer('mal')).toEqual({ estado: 'falta', proyectos: [] });
    expect(await a.modificados(['x'])).toEqual({});
  });
});

describe('portafolios: releer / escribir (web)', () => {
  const escribible = (name: string, inicial: string, permiso = 'granted') => {
    const est = { texto: inicial, cerrado: 0, aborto: 0, falla: false };
    const h = {
      ...archivo(name, inicial, permiso),
      getFile: async () => ({ name, text: async () => est.texto, lastModified: 7 }) as unknown as File,
      createWritable: async () => { let buf = ''; return { write: async (d: string) => { if (est.falla) throw new Error('disco lleno'); buf = d; }, close: async () => { est.texto = buf; est.cerrado++; }, abort: async () => { est.aborto++; } }; },
    };
    return { h, est };
  };
  it('archivo suelto: releer y escribir', async () => {
    const { h, est } = escribible('a.md', valido('A'));
    vi.stubGlobal('showOpenFilePicker', async () => [h]); vi.stubGlobal('showDirectoryPicker', vi.fn());
    const a = crearPortafoliosWeb(localDoble());
    const [o] = (await a.agregarArchivos())!;
    expect((await a.releer(o.id))?.modificado).toBe(7);
    await a.escribir(o.id, 'nuevo');
    expect(est.texto).toBe('nuevo'); expect((await a.releer(o.id))?.texto).toBe('nuevo');
    expect(await a.permisoEscritura(o.id)).toBe(true);
    expect(await a.releer('desconocido')).toBeNull();
    await expect(a.escribir('desconocido', 'x')).rejects.toThrow();
  });
  it('carpeta: escribe por nombre; ref inválido o inexistente no escribe', async () => {
    const { h, est } = escribible('a.md', valido('A'));
    const dir = carpeta('proy', [h]);
    vi.stubGlobal('showDirectoryPicker', async () => dir); vi.stubGlobal('showOpenFilePicker', vi.fn());
    const a = crearPortafoliosWeb(localDoble());
    const o = (await a.agregarCarpeta())!;
    await a.escribir(`${o.id}/a.md`, 'x'); expect(est.texto).toBe('x');
    for (const r of [`${o.id}/../a.md`, `${o.id}/b.txt`, `${o.id}/`, o.id]) await expect(a.escribir(r, 'mal')).rejects.toThrow();
    await expect(a.escribir(`${o.id}/nada.md`, 'mal')).rejects.toThrow('ya no existe');
    expect(est.texto).toBe('x');
  });
  it('permiso en "prompt": escribir lanza NotAllowedError sin bloquear; permisoEscritura lo solicita', async () => {
    const { h, est } = escribible('a.md', valido('A'), 'prompt');
    const pedir = vi.fn(async () => 'granted'); (h as { requestPermission: unknown }).requestPermission = pedir;
    vi.stubGlobal('showOpenFilePicker', async () => [h]); vi.stubGlobal('showDirectoryPicker', vi.fn());
    const a = crearPortafoliosWeb(localDoble());
    const [o] = (await a.agregarArchivos())!;
    await expect(a.escribir(o.id, 'x')).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(pedir).not.toHaveBeenCalled(); expect(est.texto).toBe(valido('A'));
    expect(await a.permisoEscritura(o.id)).toBe(true); expect(pedir).toHaveBeenCalledWith({ mode: 'readwrite' });
  });
  it('error al escribir aborta y da mensaje claro', async () => {
    const { h, est } = escribible('a.md', valido('A')); est.falla = true;
    vi.stubGlobal('showOpenFilePicker', async () => [h]); vi.stubGlobal('showDirectoryPicker', vi.fn());
    const a = crearPortafoliosWeb(localDoble());
    const [o] = (await a.agregarArchivos())!;
    await expect(a.escribir(o.id, 'x')).rejects.toThrow('No se pudo escribir');
    expect(est.aborto).toBe(1); expect(est.texto).toBe(valido('A'));
  });
});

describe('portafolios escritorio: releer / escribir', () => {
  it('delegan en la API, nunca lanzan al leer y limpian el mensaje de IPC al escribir', async () => {
    const api = { portafolio: {
      releer: async (r: string) => { if (r === 'mal') throw new Error('x'); return r === 'ok' ? { ref: 'ok', origen: 'ok', nombre: 'a.md', texto: 't', modificado: 1 } : null; },
      escribir: async (r: string) => { if (r !== 'ok') throw new Error("Error invoking remote method 'portafolio:escribir': Error: Proyecto no válido o desconocido"); },
    } } as never;
    const a = crearPortafoliosEscritorio(api, localDoble());
    expect((await a.releer('ok'))?.texto).toBe('t'); expect(await a.releer('x')).toBeNull(); expect(await a.releer('mal')).toBeNull();
    await a.escribir('ok', 'z');
    await expect(a.escribir('x', 'z')).rejects.toThrow(/^Proyecto no válido o desconocido$/);
    expect(await a.permisoEscritura('ok')).toBe(true); expect(await a.permisoEscritura('x')).toBe(false); expect(await a.permisoEscritura('mal')).toBe(false);
  });
});
