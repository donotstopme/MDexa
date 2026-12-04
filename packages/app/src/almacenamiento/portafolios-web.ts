import type { Local } from './local';
import { SUFIJO_DEFINICION, esRutaImagen, huellaTexto, rutaRelativaValida, tr, unirRuta } from '@mdexa/core';
import { CLAVE_PORTAFOLIOS, type AlmacenCompartido, type AlmacenPortafolios, type ImagenesPortafolio, type EstadoOrigen, type Origen, type Portafolio, type ProyectoLeido } from './portafolios';
import { esArchivoMDexa } from './portafolios-validar';

// Tipado mínimo de la File System Access API
type Modo = { mode: 'read' | 'readwrite' };
export type HFile = {
  kind: 'file'; name: string; getFile(): Promise<File>; isSameEntry?(o: unknown): Promise<boolean>;
  createWritable?(): Promise<{ write(d: string): Promise<void>; close(): Promise<void>; abort?(): Promise<void> }>;
  queryPermission?(o: Modo): Promise<string>; requestPermission?(o: Modo): Promise<string>;
};
export type HDir = {
  kind: 'directory'; name: string;
  values(): AsyncIterable<HFile | HDir>;
  getFileHandle(n: string, o?: { create: boolean }): Promise<HFile>;
  getDirectoryHandle?(n: string, o?: { create: boolean }): Promise<HDir>;
  removeEntry?(n: string): Promise<void>;
  resolve?(h: unknown): Promise<string[] | null>;
  isSameEntry?(o: unknown): Promise<boolean>;
  queryPermission?(o: Modo): Promise<string>; requestPermission?(o: Modo): Promise<string>;
};
type Entrada = { tipo: 'archivo' | 'carpeta'; nombre: string; handle: HFile | HDir; /** Id de la carpeta compartida de la que se derivó (su permiso cubre lo que contiene) */ padre?: string };
type Registro = Record<string, Entrada>;
type VentanaFS = { showOpenFilePicker?: (o: unknown) => Promise<HFile[]>; showDirectoryPicker?: (o: unknown) => Promise<HDir>; showSaveFilePicker?: (o: unknown) => Promise<HFile> };
/** Carpeta de imágenes recordada por archivo: misma clave y forma que la vista de un solo proyecto (`carpetas` en IndexedDB) */
type Guardada = { file: HFile; dir: HDir };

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

/** Permiso de un origen: si viene de una carpeta compartida, el de ESA carpeta (un solo diálogo para todo lo que contiene) o el propio */
async function permisoE(local: Local, e: Entrada, pedir: boolean, mode: Modo['mode'] = 'read'): Promise<boolean> {
  if (e.padre) { const p = (await registro(local))[e.padre]; if (p && (await permiso(p.handle, pedir, mode))) return true; }
  return permiso(e.handle, pedir, mode);
}

/** Handle del archivo de un ref (id, o id/nombre si es carpeta); pide permiso si `pedir`. null si no se puede. */
export async function manejadorDeRef(local: Local, ref: string, pedir = false): Promise<HFile | null> {
  const i = ref.indexOf('/'), id = i < 0 ? ref : ref.slice(0, i), e = (await registro(local))[id];
  if (!e) return null;
  try {
    if (e.tipo === 'archivo') return i < 0 && (await permisoE(local, e, pedir)) ? (e.handle as HFile) : null;
    const n = ref.slice(i + 1);
    if (i < 0 || !n || /[\\/]/.test(n) || !esMd(n) || !(await permisoE(local, e, pedir))) return null;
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
    if (!(await permisoE(local, e, pedir))) throw errorPermiso();
    try { h = await (e.handle as HDir).getFileHandle(n); }   // sin { create }: nunca crea archivos
    catch (er) { throw (er as { name?: string })?.name === 'NotAllowedError' ? errorPermiso() : new Error('El archivo del proyecto ya no existe'); }
  }
  if (!h.createWritable) throw new Error('Este navegador no permite escribir el archivo');
  if (!(await permisoE(local, e, pedir, 'readwrite')) && !(await permiso(h, pedir, 'readwrite'))) throw errorPermiso();
  return h;
}

/**
 * Imágenes por proyecto. Para una carpeta del Portafolio, la carpeta del .md es la propia carpeta elegida (sólo hace falta
 * subir su permiso a escritura); para un archivo suelto, se pide la carpeta con un selector y se recuerda por archivo.
 */
function imagenesWeb(local: Local, w: () => VentanaFS): ImagenesPortafolio {
  const urls = new Map<string, string | null>();
  const clave = (ref: string, ruta: string) => ref + '\0' + ruta;
  const dirDe = async (ref: string): Promise<HDir | null> => {
    const i = ref.indexOf('/'), id = i < 0 ? ref : ref.slice(0, i), e = (await registro(local))[id];
    if (!e) return null;
    if (e.tipo === 'carpeta') return i >= 0 ? (e.handle as HDir) : null;
    if (i >= 0) return null;
    for (const c of (await local.get<Guardada[]>('carpetas')) ?? []) { try { if (await c.file.isSameEntry?.(e.handle)) return c.dir; } catch { /* siguiente */ } }
    return null;
  };
  const hoja = async (ref: string, ruta: string, crear: boolean) => {
    if (!esRutaImagen(ruta)) throw new Error('Ruta de imagen no válida');
    let d = await dirDe(ref);
    if (!d?.getDirectoryHandle) throw new Error('No hay acceso a la carpeta del proyecto');
    const [carpeta, nombre] = ruta.split('/') as [string, string];
    d = await d.getDirectoryHandle!(carpeta, { create: crear });
    return { dir: d, nombre };
  };
  const rw = async (d: HDir, pedir: boolean) => permiso(d, pedir, 'readwrite');
  return {
    disponible: () => !!w().showDirectoryPicker,
    async acceso(ref) { const d = await dirDe(ref); return !!d && rw(d, false); },
    async pedirCarpeta(ref) {
      const id = ref.indexOf('/') < 0 ? ref : ref.slice(0, ref.indexOf('/')), e = (await registro(local))[id];
      if (!e || !w().showDirectoryPicker) return { ok: false, aviso: 'Las imágenes necesitan Chrome o Edge.' };
      try {
        const d = await dirDe(ref);
        if (d && (await rw(d, true))) return { ok: true };
        if (e.tipo === 'carpeta') return { ok: false, aviso: 'No se dio permiso para escribir en la carpeta del proyecto.' };
        const elegida = await w().showDirectoryPicker!({ id: 'mdexa-imagenes', mode: 'readwrite', startIn: e.handle });
        const ruta = await elegida.resolve?.(e.handle);
        if (!ruta || ruta.length !== 1) return { ok: false, aviso: `Elige la carpeta donde está "${ruta?.[0] ?? e.nombre}" (no una subcarpeta ni otra carpeta).` };
        const otras: Guardada[] = [];
        for (const c of (await local.get<Guardada[]>('carpetas')) ?? []) { try { if (!(await c.file.isSameEntry?.(e.handle))) otras.push(c); } catch { /* se descarta */ } }
        await local.set('carpetas', [{ file: e.handle as HFile, dir: elegida }, ...otras].slice(0, 30));
        return { ok: await rw(elegida, true) };
      } catch (er) { return aborto(er) ? { ok: false } : { ok: false, aviso: `No se pudo abrir la carpeta: ${(er as Error).message}` }; }
    },
    async guardar(ref, ruta, datos) {
      const { dir, nombre } = await hoja(ref, ruta, true);
      const wr = await (await dir.getFileHandle(nombre, { create: true })).createWritable!();
      await wr.write(datos as unknown as string); await wr.close();
      const k = clave(ref, ruta), u = urls.get(k); if (u) URL.revokeObjectURL(u);
      urls.set(k, URL.createObjectURL(datos));
    },
    async url(ref, ruta) {
      const k = clave(ref, ruta);
      if (urls.has(k)) return urls.get(k) ?? null;
      let u: string | null = null;
      try { const { dir, nombre } = await hoja(ref, ruta, false); u = URL.createObjectURL(await (await dir.getFileHandle(nombre)).getFile()); } catch { /* no está */ }
      urls.set(k, u); return u;
    },
    async borrar(ref, ruta) {
      try { const { dir, nombre } = await hoja(ref, ruta, false); await dir.removeEntry?.(nombre); } catch { /* ya no estaba */ }
      const k = clave(ref, ruta), u = urls.get(k); if (u) URL.revokeObjectURL(u); urls.delete(k);
    },
    liberar(ref) { for (const [k, u] of urls) if (!ref || k.startsWith(ref + '\0')) { if (u) URL.revokeObjectURL(u); urls.delete(k); } },
  };
}

/** Portafolio compartido (web): UNA carpeta con permiso; los orígenes son rutas relativas que se resuelven con sus handles, que heredan ese permiso */
function compartidoWeb(local: Local, w: () => VentanaFS, alta: (t: 'archivo' | 'carpeta', h: HFile | HDir, padre?: string) => Promise<Origen>): AlmacenCompartido {
  const carpeta = async (id: string): Promise<(Entrada & { handle: HDir }) | null> => { const e = (await registro(local))[id]; return e && e.tipo === 'carpeta' ? (e as Entrada & { handle: HDir }) : null; };
  const esDef = (n: string) => n.toLowerCase().endsWith(SUFIJO_DEFINICION) && !/[\\/]/.test(n) && n.length <= 255;
  const lista = async (d: HDir) => { const r: string[] = []; try { for await (const h of d.values()) if (h.kind === 'file' && esDef(h.name)) r.push(h.name); } catch { /* sin lista */ } return r.sort((a, b) => a.localeCompare(b)); };
  const archivoDef = async (d: HDir, n: string, crear = false): Promise<HFile | null> => { try { return await d.getFileHandle(n, crear ? { create: true } : undefined); } catch { return null; } };
  return {
    async elegirCarpeta() {
      const v = w();
      if (!v.showDirectoryPicker) return null;
      try {
        const d = await v.showDirectoryPicker({ id: 'mdexa-compartido', mode: 'readwrite' });
        const o = await alta('carpeta', d);
        return { dir: o.id, nombre: d.name, definiciones: await lista(d) };
      } catch (e) { if (!aborto(e)) console.warn(e); return null; }
    },
    async definiciones(dir) { const e = await carpeta(dir); return e && (await permisoE(local, e, false)) ? lista(e.handle) : []; },
    async leerDefinicion(dir, archivo) {
      const e = await carpeta(dir);
      if (!e || !esDef(archivo)) return { estado: 'falta' };
      try {
        if (!(await permisoE(local, e, false))) return { estado: 'permiso' };
        const h = await archivoDef(e.handle, archivo); if (!h) return { estado: 'falta' };
        const f = await h.getFile(), texto = await f.text();
        return { estado: 'ok', texto, hash: huellaTexto(texto), modificado: f.lastModified, tamano: f.size };
      } catch (er) { return { estado: (er as { name?: string })?.name === 'NotAllowedError' ? 'permiso' : 'falta' }; }
    },
    async sondear(dir, archivo) {
      try { const e = await carpeta(dir); if (!e || !esDef(archivo)) return null; const h = await archivoDef(e.handle, archivo); return h ? (await h.getFile()).lastModified : null; } catch { return null; }
    },
    async resolver(dir, tipo, ruta) {
      if (!rutaRelativaValida(ruta)) return null;
      const e = await carpeta(dir); if (!e) return null;
      try {
        if (ruta === '.') return tipo === 'carpeta' ? { ...(await alta('carpeta', e.handle, dir)), rutaRel: '.' } : null;
        const partes = ruta.split('/'), ultimo = partes.pop()!;
        let d: HDir = e.handle;
        for (const p of partes) { if (!d.getDirectoryHandle) return null; d = await d.getDirectoryHandle(p); }
        if (tipo === 'archivo') {
          if (!/\.md$/i.test(ultimo)) return null;
          return { ...(await alta('archivo', await d.getFileHandle(ultimo), dir)), rutaRel: ruta };
        }
        if (!d.getDirectoryHandle) return null;
        return { ...(await alta('carpeta', await d.getDirectoryHandle(ultimo), dir)), rutaRel: ruta };
      } catch { return null; }   // no existe (o es de otro tipo): el origen queda «falta»
    },
    async rutaRelativa(dir, origenId) {
      try {
        const e = await carpeta(dir), o = (await registro(local))[origenId];
        if (!e || !o) return null;
        if (origenId === dir || (await e.handle.isSameEntry?.(o.handle))) return o.tipo === 'carpeta' ? '.' : null;
        const r = await e.handle.resolve?.(o.handle);
        return r && r.length ? unirRuta(r) : null;
      } catch { return null; }
    },
    async escribirDefinicion(dir, archivo, texto, hashEsperado) {
      const e = await carpeta(dir);
      if (!e || !esDef(archivo)) return { ok: false, motivo: 'error', aviso: tr('La carpeta compartida ya no está disponible') };
      if (!(await permiso(e.handle, false, 'readwrite'))) return { ok: false, motivo: 'permiso' };
      let escritor: Awaited<ReturnType<NonNullable<HFile['createWritable']>>> | undefined;
      try {
        let h = await archivoDef(e.handle, archivo);
        if (hashEsperado === null) { if (h) return { ok: false, motivo: 'existe' }; h = await archivoDef(e.handle, archivo, true); }
        else {
          if (!h) return { ok: false, motivo: 'cambio' };
          if (huellaTexto(await (await h.getFile()).text()) !== hashEsperado) return { ok: false, motivo: 'cambio' };
        }
        if (!h || !h.createWritable) return { ok: false, motivo: 'error', aviso: tr('Este navegador no permite escribir el archivo') };
        escritor = await h.createWritable();
        await escritor.write(texto); await escritor.close(); escritor = undefined;   // el navegador escribe en un archivo temporal y lo confirma al cerrar: atómico
        return { ok: true, hash: huellaTexto(texto), modificado: (await h.getFile()).lastModified };
      } catch (er) {
        await escritor?.abort?.().catch(() => {});
        return (er as { name?: string })?.name === 'NotAllowedError' ? { ok: false, motivo: 'permiso' } : { ok: false, motivo: 'error', aviso: (er as Error)?.message };
      }
    },
    async puedeEscribir(dir, _archivo, pedir) { try { const e = await carpeta(dir); return !!e && (await permiso(e.handle, pedir, 'readwrite')); } catch { return false; } },
    async pedirPermiso(dir) { try { const e = await carpeta(dir); return !!e && (await permiso(e.handle, true)); } catch { return false; } },
  };
}

export function crearPortafoliosWeb(local: Local): AlmacenPortafolios {
  const w = () => globalThis as unknown as VentanaFS;
  const alta = async (tipo: 'archivo' | 'carpeta', handle: HFile | HDir, padre?: string): Promise<Origen> => {
    const r = await registro(local);
    for (const [id, e] of Object.entries(r)) {   // mismo archivo/carpeta: se reutiliza
      try {
        if (e.tipo === tipo && await (e.handle as { isSameEntry?(o: unknown): Promise<boolean> }).isSameEntry?.(handle)) {
          if (padre && !e.padre && id !== padre) { e.padre = padre; await local.set(CLAVE_HANDLES, r); }
          return { id, tipo, nombre: e.nombre };
        }
      } catch { /* siguiente */ }
    }
    const id = nuevoId(); r[id] = { tipo, nombre: handle.name, handle, ...(padre ? { padre } : {}) };
    await local.set(CLAVE_HANDLES, r);
    return { id, tipo, nombre: handle.name };
  };
  const proyecto = async (origen: string, ref: string, h: HFile): Promise<ProyectoLeido> => {
    const f = await h.getFile();
    return { ref, origen, nombre: f.name, texto: await f.text(), modificado: f.lastModified };
  };
  return {
    imagenes: imagenesWeb(local, w),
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
        if (!(await permisoE(local, e, false))) return vacio('permiso');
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
    async reconectar(o) {
      const v = w();
      if (!v.showOpenFilePicker || !v.showDirectoryPicker) return { aviso: tr('Este navegador no puede elegir archivos del equipo; usa Chrome o Edge.') };
      try {
        const h: HFile | HDir = o.tipo === 'carpeta'
          ? await v.showDirectoryPicker({ id: 'mdexa-portafolio', mode: 'read' })
          : (await v.showOpenFilePicker({ multiple: false, types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }] }))[0]!;
        if (!h) return null;
        if (h.name.toLowerCase() !== o.nombre.toLowerCase()) return { aviso: tr('Elegiste «{h}», pero el portafolio esperaba «{n}».', { h: h.name, n: o.nombre }) };
        return { origen: await alta(o.tipo, h) };
      } catch (e) { if (!aborto(e)) console.warn(e); return null; }
    },
    async crearProyecto({ nombre, texto, carpeta }) {
      if (!/^[^\\/\0]+\.md$/i.test(nombre)) throw new Error(tr('Nombre de archivo no válido'));
      try {
        let h: HFile;
        if (carpeta) {
          const e = (await registro(local))[carpeta];
          if (!e || e.tipo !== 'carpeta') throw new Error(tr('La carpeta del portafolio ya no está disponible'));
          const d = e.handle as HDir;
          if (!(await permiso(d, true, 'readwrite'))) throw new Error(tr('Sin permiso para escribir en la carpeta «{n}»', { n: e.nombre }));
          try { await d.getFileHandle(nombre); return { existe: true, nombre }; }   // ya existe: no se toca
          catch (er) { if ((er as { name?: string })?.name !== 'NotFoundError') throw er; }
          h = await d.getFileHandle(nombre, { create: true });
        } else {
          if (!w().showSaveFilePicker) throw new Error(tr('Este navegador no puede crear archivos; usa Chrome o Edge.'));
          h = await w().showSaveFilePicker!({ suggestedName: nombre, id: 'mdexa-proyecto', types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }] });
          if ((await h.getFile()).size > 0) return { existe: true, nombre: h.name };   // el navegador ya preguntó, pero aquí no se pisa nada
        }
        if (!h.createWritable) throw new Error(tr('Este navegador no permite escribir el archivo'));
        const wr = await h.createWritable();
        try { await wr.write(texto); await wr.close(); } catch (er) { await wr.abort?.().catch(() => {}); throw er; }
        return carpeta ? { nombre: h.name } : { nombre: h.name, origen: await alta('archivo', h) };
      } catch (e) {
        if (aborto(e)) return null;
        throw (e as { name?: string })?.name === 'NotAllowedError' ? new Error(tr('Sin permiso para escribir ahí')) : e;
      }
    },
    async permisoEscritura(ref) { try { await manejadorEscritura(local, ref, true); return true; } catch { return false; } },
    async pedirPermiso(origen) { try { const e = (await registro(local))[origen]; return !!e && (await permisoE(local, e, true)); } catch { return false; } },
    compartido: compartidoWeb(local, w, alta),
  };
}
