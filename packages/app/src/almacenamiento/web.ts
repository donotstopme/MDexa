import { parseMD, tr } from '@mdexa/core';
import type { Almacenamiento, ArchivoAbierto } from './tipos';
import type { Local } from './local';
import { manejadorDeRef } from './portafolios-web';

const tiposMD = [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }];

// Tipado mínimo de la File System Access API (aún no está en lib.dom en todas las versiones)
type Escritor = { write(t: string): Promise<void>; close(): Promise<void> };
type Carpeta = {
  getDirectoryHandle(n: string, o?: { create: boolean }): Promise<Carpeta>;
  getFileHandle(n: string, o?: { create: boolean }): Promise<Manejador>;
  removeEntry(n: string): Promise<void>;
  queryPermission(o: { mode: 'readwrite' }): Promise<string>;
  requestPermission(o: { mode: 'readwrite' }): Promise<string>;
  resolve(h: Manejador): Promise<string[] | null>;
};
type Manejador = {
  isSameEntry?(o: unknown): Promise<boolean>;
  getFile(): Promise<File>;
  createWritable(): Promise<Escritor>;
  requestPermission(o: { mode: 'read' | 'readwrite' }): Promise<string>;
  queryPermission?(o: { mode: 'read' }): Promise<string>;
};
type VentanaFS = Window & { showOpenFilePicker?: (o: unknown) => Promise<Manejador[]>; showSaveFilePicker?: (o: unknown) => Promise<Manejador & { name: string }>; showDirectoryPicker?: (o: unknown) => Promise<Carpeta> };

async function leer(h: Manejador): Promise<ArchivoAbierto> {
  const f = await h.getFile();
  return { nombre: f.name, texto: await f.text() };
}

export function viaInput(): Promise<ArchivoAbierto | null> {
  return new Promise(resolve => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = '.md,text/markdown';
    i.onchange = async () => { const f = i.files?.[0]; resolve(f ? { nombre: f.name, texto: await f.text() } : null); };
    i.oncancel = () => resolve(null);
    i.click();
  });
}

export function crearAlmacenamientoWeb(local?: Local): Almacenamiento {
  let manejador: Manejador | null = null, carpeta: Carpeta | null = null, carpetaOk = false;
  const urls = new Map<string, string | null>();
  type Guardada = { file: Manejador; dir: Carpeta };
  const carpetasGuardadas = async () => (await local?.get<Guardada[]>('carpetas')) ?? [];
  /** Al abrir un .md: ¿ya diste acceso a su carpeta antes? */
  const buscarCarpeta = async () => {
    carpeta = null; carpetaOk = false; urls.forEach(u => u && URL.revokeObjectURL(u)); urls.clear();
    if (!manejador) return;
    for (const c of await carpetasGuardadas()) { try { if (await c.file.isSameEntry?.(manejador)) { carpeta = c.dir; break; } } catch { /* siguiente */ } }
    if (carpeta) try { carpetaOk = (await carpeta.queryPermission({ mode: 'readwrite' })) === 'granted'; } catch { carpetaOk = false; }
  };
  const archivoImg = async (ruta: string, crear = false) => {
    const partes = ruta.split('/').filter(Boolean); let d = carpeta!;
    for (const p of partes.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: crear });
    return { dir: d, nombre: partes[partes.length - 1] };
  };
  const w = window as VentanaFS;
  type Ultimo = { file: Manejador; nombre: string };
  const ultimo = async () => { try { return (await local?.get<Ultimo>('ultimo')) ?? null; } catch { return null; } };
  const recordar = async (file: Manejador, nombre: string) => { try { await local?.set('ultimo', { file, nombre }); } catch { /* no se pudo guardar: habrá que elegirlo otra vez */ } };
  const usar = async (h: Manejador) => { manejador = h; await buscarCarpeta(); return leer(h); };
  /* Archivos recientes: misma clave y forma que el HTML de un solo archivo ('recientes' en IndexedDB `mdexa`) */
  type Reciente = { name: string; handle: Manejador; abierto: string; proyecto?: string };
  const leerRecientes = async () => { try { return (await local?.get<Reciente[]>('recientes')) ?? []; } catch { return []; } };
  const guardarRecientes = async (r: Reciente[]) => { try { await local?.set('recientes', r); } catch { /* sin almacenamiento local */ } };
  const registrar = async (h: Manejador, texto: string) => {
    const otros: Reciente[] = [];
    for (const r of await leerRecientes()) { try { if (!(await r.handle.isSameEntry?.(h))) otros.push(r); } catch { otros.push(r); } }
    let proyecto = ''; try { proyecto = parseMD(texto).meta.proyecto || ''; } catch { /* sin nombre de proyecto */ }
    await guardarRecientes([{ name: (h as Manejador & { name?: string }).name ?? '', handle: h, abierto: new Date().toISOString(), proyecto }, ...otros].slice(0, 12));
  };
  const conRecientes = w.showOpenFilePicker && local ? {
    async recientes() {
      const lista = await leerRecientes();
      return Promise.all(lista.map(async r => ({ nombre: r.name, proyecto: r.proyecto || '', abierto: r.abierto, actual: await (async () => { try { return !!manejador && !!(await r.handle.isSameEntry?.(manejador)); } catch { return false; } })() })));
    },
    async abrirReciente(i: number) {
      const r = (await leerRecientes())[i];
      if (!r) return null;
      let perm = await r.handle.queryPermission?.({ mode: 'read' });
      if (perm !== 'granted') perm = await r.handle.requestPermission({ mode: 'read' });
      if (perm !== 'granted') throw new Error(tr('No se dio permiso para leer el archivo.'));
      const a = await usar(r.handle);
      await recordar(r.handle, a.nombre); await registrar(r.handle, a.texto);
      return a;
    },
    async quitarReciente(i: number) { const l = await leerRecientes(); l.splice(i, 1); await guardarRecientes(l); },
    async limpiarRecientes() { await guardarRecientes([]); },
  } : {};
  return {
    ...conRecientes,
    async reabrirUltimo() {
      const u = await ultimo();
      if (!u || (await u.file.queryPermission?.({ mode: 'read' })) !== 'granted') return null;
      return usar(u.file);
    },
    async abrirRef(ref) {
      if (!local) return null;
      try {
        const h = await manejadorDeRef(local, ref, true);
        if (!h) return null;
        const a = await usar(h as unknown as Manejador);
        await recordar(h as unknown as Manejador, a.nombre);
        return a;
      } catch { return null; }
    },
    async pendiente() { return (await ultimo())?.nombre ?? null; },
    async abrirPendiente() {
      const u = await ultimo();
      if (!u) return null;
      if ((await u.file.requestPermission({ mode: 'read' })) !== 'granted') throw new Error(tr('No se dio permiso para leer el archivo.'));
      return usar(u.file);
    },
    async abrir() {
      if (!w.showOpenFilePicker) { manejador = null; return viaInput(); }
      try {
        [manejador] = await w.showOpenFilePicker({ types: tiposMD, multiple: false });
      } catch (e) {
        if ((e as DOMException).name === 'AbortError') return null;
        throw e;
      }
      const a = await usar(manejador);
      await recordar(manejador, a.nombre); await registrar(manejador, a.texto);
      return a;
    },
    async releer() { return manejador ? leer(manejador) : null; },
    puedeEscribir: () => manejador !== null,
    async permisoEscritura() { return !!manejador && (await manejador.requestPermission({ mode: 'readwrite' })) === 'granted'; },
    async crear(nombreSugerido, texto) {
      if (!w.showSaveFilePicker) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([texto], { type: 'text/markdown' })); a.download = nombreSugerido; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        return null;
      }
      let h: Manejador & { name: string };
      try { h = await w.showSaveFilePicker({ suggestedName: nombreSugerido, types: tiposMD }); }
      catch (e) { if ((e as DOMException).name === 'AbortError') return null; throw e; }
      const wr = await h.createWritable(); await wr.write(texto); await wr.close();
      manejador = h; await buscarCarpeta(); await recordar(h, h.name); return h.name;
    },
    imagenesDisponibles: () => !!manejador && !!w.showDirectoryPicker,
    imagenesAcceso: async () => carpetaOk,
    async pedirCarpeta() {
      if (!manejador || !w.showDirectoryPicker) return { ok: false, aviso: tr('Las imágenes necesitan Chrome o Edge y el archivo abierto desde una carpeta (no funciona con la copia del navegador).') };
      try {
        if (carpeta && !carpetaOk) { carpetaOk = (await carpeta.requestPermission({ mode: 'readwrite' })) === 'granted'; if (carpetaOk) return { ok: true }; }
        const d = await w.showDirectoryPicker({ id: 'mdexa-imagenes', mode: 'readwrite', startIn: manejador });
        const ruta = await d.resolve(manejador);
        if (!ruta || ruta.length !== 1) return { ok: false, aviso: `Elige la carpeta donde está "${ruta?.[0] ?? 'el archivo'}" (no una subcarpeta ni otra carpeta).` };
        carpeta = d; carpetaOk = true; urls.forEach(u => u && URL.revokeObjectURL(u)); urls.clear();
        const otras: Guardada[] = [];
        for (const c of await carpetasGuardadas()) { try { if (!(await c.file.isSameEntry?.(manejador))) otras.push(c); } catch { /* se descarta */ } }
        await local?.set('carpetas', [{ file: manejador, dir: d }, ...otras].slice(0, 30));
        return { ok: true };
      } catch (e) { return (e as DOMException).name === 'AbortError' ? { ok: false } : { ok: false, aviso: tr('No se pudo abrir la carpeta: {e}', { e: (e as Error).message }) }; }
    },
    async guardarImagen(ruta, datos) {
      const { dir, nombre } = await archivoImg(ruta, true);
      const wr = await (await dir.getFileHandle(nombre, { create: true })).createWritable(); await wr.write(datos as unknown as string); await wr.close();
      urls.set(ruta, URL.createObjectURL(datos));
    },
    async urlImagen(ruta) {
      if (urls.has(ruta)) return urls.get(ruta) ?? null;
      let u: string | null = null;
      try { const { dir, nombre } = await archivoImg(ruta); u = URL.createObjectURL(await (await dir.getFileHandle(nombre)).getFile()); } catch { /* no está */ }
      urls.set(ruta, u); return u;
    },
    async borrarImagen(ruta) {
      try { const { dir, nombre } = await archivoImg(ruta); await dir.removeEntry(nombre); } catch { /* ya no estaba */ }
      const u = urls.get(ruta); if (u) URL.revokeObjectURL(u); urls.delete(ruta);
    },
    liberarImagenes() { urls.forEach(u => u && URL.revokeObjectURL(u)); urls.clear(); },
    async escribir(texto) {
      if (!manejador) throw new Error(tr('No hay archivo abierto'));
      const w = await manejador.createWritable();
      await w.write(texto); await w.close();
    },
  };
}
