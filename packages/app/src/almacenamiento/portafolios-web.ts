import type { Local } from './local';
import { CLAVE_PORTAFOLIOS, type AlmacenPortafolios, type EstadoOrigen, type Origen, type Portafolio, type ProyectoLeido } from './portafolios';
import { esArchivoMDexa } from './portafolios-validar';

// Tipado mínimo de la File System Access API
type Modo = { mode: 'read' | 'readwrite' };
export type HFile = {
  kind: 'file'; name: string; getFile(): Promise<File>;
  createWritable?(): Promise<{ write(d: string): Promise<void>; close(): Promise<void>; abort?(): Promise<void> }>;
  queryPermission?(o: Modo): Promise<string>; requestPermission?(o: Modo): Promise<string>;
};
export type HDir = {
  kind: 'directory'; name: string;
  values(): AsyncIterable<HFile | HDir>;
  getFileHandle(n: string): Promise<HFile>;
  queryPermission?(o: Modo): Promise<string>; requestPermission?(o: Modo): Promise<string>;
};
type Entrada = { tipo: 'archivo' | 'carpeta'; nombre: string; handle: HFile | HDir };
type Registro = Record<string, Entrada>;
type VentanaFS = { showOpenFilePicker?: (o: unknown) => Promise<HFile[]>; showDirectoryPicker?: (o: unknown) => Promise<HDir> };

export const CLAVE_HANDLES = 'portafolio-handles';
const registro = async (local: Local) => (await local.get<Registro>(CLAVE_HANDLES)) ?? {};
const nuevoId = () => (globalThis.crypto?.randomUUID?.() ?? `o${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
const aborto = (e: unknown) => (e as { name?: string })?.name === 'AbortError';
const esMd = (n: string) => /\.md$/i.test(n);

/** Permiso de lectura: consulta; si `pedir` (desde un clic) y hace falta, lo solicita */
async function permiso(h: HFile | HDir, pedir: boolean, mode: Modo['mode'] = 'read'): Promise<boolean> {
  try {
    if ((await h.queryPermission?.({ mode })) === 'granted') return true;
    return pedir && (await h.requestPermission?.({ mode })) === 'granted';
  } catch { return false; }
}

/** Handle del archivo de un ref (id, o id/nombre si es carpeta); pide permiso si `pedir`. null si no se puede. */
export async function manejadorDeRef(local: Local, ref: string, pedir = false): Promise<HFile | null> {
  const i = ref.indexOf('/'), id = i < 0 ? ref : ref.slice(0, i), e = (await registro(local))[id];
  if (!e) return null;
  try {
    if (e.tipo === 'archivo') return i < 0 && (await permiso(e.handle, pedir)) ? (e.handle as HFile) : null;
    const n = ref.slice(i + 1);
    if (i < 0 || !n || /[\\/]/.test(n) || !esMd(n) || !(await permiso(e.handle, pedir))) return null;
    return await (e.handle as HDir).getFileHandle(n);
  } catch { return null; }
}

const errorPermiso = () => Object.assign(new Error('Sin permiso para escribir el archivo del proyecto'), { name: 'NotAllowedError' });

/**
 * Handle del archivo de un ref listo para escribir. `pedir` (desde un clic) solicita el permiso de escritura.
 * Lanza Error claro: 'NotAllowedError' si falta permiso, otro si el ref no existe o no se puede escribir aquí.
 */
async function manejadorEscritura(local: Local, ref: string, pedir: boolean): Promise<HFile> {
  const i = ref.indexOf('/'), id = i < 0 ? ref : ref.slice(0, i), e = (await registro(local))[id];
  if (!e) throw new Error('Proyecto desconocido');
  let h: HFile;
  if (e.tipo === 'archivo') {
    if (i >= 0) throw new Error('Proyecto no válido');
    h = e.handle as HFile;
  } else {
    const n = ref.slice(i + 1);
    if (i < 0 || !n || /[\\/]/.test(n) || !esMd(n)) throw new Error('Proyecto no válido');
    if (!(await permiso(e.handle, pedir))) throw errorPermiso();
    try { h = await (e.handle as HDir).getFileHandle(n); }   // sin { create }: nunca crea archivos
    catch (er) { throw (er as { name?: string })?.name === 'NotAllowedError' ? errorPermiso() : new Error('El archivo del proyecto ya no existe'); }
  }
  if (!h.createWritable) throw new Error('Este navegador no permite escribir el archivo');
  if (!(await permiso(h, pedir, 'readwrite'))) throw errorPermiso();
  return h;
}

export function crearPortafoliosWeb(local: Local): AlmacenPortafolios {
  const w = () => globalThis as unknown as VentanaFS;
  const alta = async (tipo: 'archivo' | 'carpeta', handle: HFile | HDir): Promise<Origen> => {
    const r = await registro(local);
    for (const [id, e] of Object.entries(r)) {   // mismo archivo/carpeta: se reutiliza
      try { if (e.tipo === tipo && await (e.handle as { isSameEntry?(o: unknown): Promise<boolean> }).isSameEntry?.(handle)) return { id, tipo, nombre: e.nombre }; } catch { /* siguiente */ }
    }
    const id = nuevoId(); r[id] = { tipo, nombre: handle.name, handle };
    await local.set(CLAVE_HANDLES, r);
    return { id, tipo, nombre: handle.name };
  };
  const proyecto = async (origen: string, ref: string, h: HFile): Promise<ProyectoLeido> => {
    const f = await h.getFile();
    return { ref, origen, nombre: f.name, texto: await f.text(), modificado: f.lastModified };
  };
  return {
    disponible: () => !!w().showOpenFilePicker && !!w().showDirectoryPicker,
    async listar() { try { return (await local.get<Portafolio[]>(CLAVE_PORTAFOLIOS)) ?? []; } catch { return []; } },
    guardar: ps => local.set(CLAVE_PORTAFOLIOS, ps),
    async agregarArchivos() {
      try {
        const hs = await w().showOpenFilePicker!({ multiple: true, types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }] });
        const out: Origen[] = []; for (const h of hs) out.push(await alta('archivo', h));
        return out.length ? out : null;
      } catch (e) { if (!aborto(e)) console.warn(e); return null; }
    },
    async agregarCarpeta() {
      try { return await alta('carpeta', await w().showDirectoryPicker!({ id: 'mdexa-portafolio', mode: 'read' })); }
      catch (e) { if (!aborto(e)) console.warn(e); return null; }
    },
    async quitarOrigen(id) { try { const r = await registro(local); delete r[id]; await local.set(CLAVE_HANDLES, r); } catch { /* sin cambios */ } },
    async leer(origen) {
      const vacio = (estado: EstadoOrigen) => ({ estado, proyectos: [] as ProyectoLeido[] });
      try {
        const e = (await registro(local))[origen];
        if (!e) return vacio('falta');
        if (!(await permiso(e.handle, false))) return vacio('permiso');
        if (e.tipo === 'archivo') return { estado: 'ok' as const, proyectos: [await proyecto(origen, origen, e.handle as HFile)] };
        const proyectos: ProyectoLeido[] = [];
        for await (const h of (e.handle as HDir).values()) {
          if (h.kind !== 'file' || !esMd(h.name)) continue;
          try { const p = await proyecto(origen, `${origen}/${h.name}`, h); if (esArchivoMDexa(p.texto)) proyectos.push(p); } catch { /* omitido */ }
        }
        proyectos.sort((a, b) => a.nombre.localeCompare(b.nombre));
        return { estado: 'ok' as const, proyectos };
      } catch (er) { return vacio((er as { name?: string })?.name === 'NotAllowedError' ? 'permiso' : 'falta'); }
    },
    async modificados(refs) {
      const r: Record<string, number> = {};
      await Promise.all(refs.map(async ref => {
        try { const h = await manejadorDeRef(local, ref); if (h) r[ref] = (await h.getFile()).lastModified; } catch { /* sin dato */ }
      }));
      return r;
    },
    async releer(ref) {
      try {
        const h = await manejadorDeRef(local, ref);
        if (!h) return null;
        const i = ref.indexOf('/');
        return await proyecto(i < 0 ? ref : ref.slice(0, i), ref, h);
      } catch { return null; }
    },
    async escribir(ref, texto) {
      const h = await manejadorEscritura(local, ref, false);
      let w;
      try {
        w = await h.createWritable!();
        await w.write(texto); await w.close();
      } catch (e) {
        await w?.abort?.().catch(() => {});
        const n = (e as { name?: string })?.name;
        throw n === 'NotAllowedError' ? errorPermiso() : n === 'NotFoundError' ? new Error('El archivo del proyecto ya no existe') : new Error(`No se pudo escribir el archivo del proyecto${(e as Error)?.message ? `: ${(e as Error).message}` : ''}`);
      }
    },
    async permisoEscritura(ref) { try { await manejadorEscritura(local, ref, true); return true; } catch { return false; } },
    async pedirPermiso(origen) { try { const e = (await registro(local))[origen]; return !!e && (await permiso(e.handle, true)); } catch { return false; } },
  };
}
