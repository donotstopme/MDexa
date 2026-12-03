import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { candadoNuevo, parseMD, toMD } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';
import { EditorPortafolio } from '../src/estado/editorPortafolio';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8');
const md = (nombre: string) => demo.replaceAll('Lanzamiento Portal de Clientes', nombre);
const orig = (id: string): Origen => ({ id, tipo: 'archivo', nombre: id });

/** Almacén falso: guarda cada escritura (para comprobar que sólo se escribe lo que cambió) */
function falso(disco: Record<string, string>) {
  let reloj = 1;
  const mod: Record<string, number> = Object.fromEntries(Object.keys(disco).map(k => [k, reloj]));
  const escrituras: string[] = [], archivos = new Map<string, Blob>();
  const alm: AlmacenPortafolios & { disco: typeof disco; escrituras: string[]; permiso: Record<string, boolean>; archivos: Map<string, Blob> } = {
    disco, escrituras, archivos, permiso: {},
    imagenes: {
      disponible: () => true, acceso: async () => true, pedirCarpeta: async () => ({ ok: true }),
      guardar: async (ref, ruta, datos) => { archivos.set(ref + '|' + ruta, datos); },
      url: async (ref, ruta) => (archivos.has(ref + '|' + ruta) ? 'blob:' + ref + '|' + ruta : null),
      borrar: async (ref, ruta) => { archivos.delete(ref + '|' + ruta); }, liberar: () => {},
    },
    disponible: () => true,
    listar: async () => [{ id: 'p', nombre: 'P', origenes: Object.keys(disco).map(orig) } as Portafolio],
    guardar: async () => {}, agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async id => ({ estado: 'ok', proyectos: disco[id] === undefined ? [] : [{ ref: id, origen: id, nombre: id + '.md', texto: disco[id]!, modificado: mod[id]! } as ProyectoLeido] }),
    modificados: async refs => Object.fromEntries(refs.map(r => [r, mod[r]!])),
    pedirPermiso: async () => true,
    releer: async ref => (disco[ref] === undefined ? null : { ref, origen: ref, nombre: ref + '.md', texto: disco[ref]!, modificado: mod[ref]! }),
    escribir: async (ref, texto) => { disco[ref] = texto; mod[ref] = ++reloj; escrituras.push(ref); },
    permisoEscritura: async ref => alm.permiso[ref] !== false,
  };
  return alm;
}

async function armar(extra: Record<string, string> = {}) {
  const alm = falso({ a: md('Alfa'), b: md('Beta'), c: md('Gamma'), ...extra });
  const store = new StorePortafolios(alm);
  await store.iniciar();
  const avisos: string[] = [];
  const editor = new EditorPortafolio({
    almacen: alm, store, usuario: () => 'Ana', latidoMs: 60e3,
    ui: { confirmar: async () => true, avisar: m => { avisos.push(m); }, pedirUsuario: async () => 'Ana' },
  });
  return { alm, store, editor, avisos };
}
const luis = (texto: string) => toMD({ ...parseMD(texto), candado: candadoNuevo(null, 'Luis') });
const png = () => new File([new Uint8Array([137, 80, 78, 71])], 'captura.png', { type: 'image/png' });
const imgsDe = (alm: { disco: Record<string, string> }, ref: string) => parseMD(alm.disco[ref]!).imagenes;

describe('imágenes de un proyecto del Portafolio', () => {
  it('se guardan en la carpeta de SU proyecto y se anotan sólo en su .md y su bitácora', async () => {
    const { alm, editor } = await armar();
    const antes = { a: alm.disco.a, c: alm.disco.c };
    expect(await editor.agregarImagenes('b', 2, [png()])).toBe(true); await editor.esperar();
    const im = imgsDe(alm, 'b');
    expect(im.length).toBe(1); expect(im[0]!.act).toBe(2); expect(im[0]!.archivo).toMatch(/^b-imagenes\/2-\d{8}-\d{6}-[a-z0-9]+\.png$|^[a-z0-9-]+-imagenes\/2-/);
    expect(alm.archivos.has('b|' + im[0]!.archivo)).toBe(true); expect([...alm.archivos.keys()].length).toBe(1);
    expect(parseMD(alm.disco.b!).bitacora.some(e => e.accion === 'imagen' && e.act === 2)).toBe(true);
    expect(alm.disco.a).toBe(antes.a); expect(alm.disco.c).toBe(antes.c);
    expect(parseMD(alm.disco.b!).candado).toBeNull();   // no hizo falta tomarlo
    expect(editor.getSnapshot().fusion.doc.imagenes.length).toBe(1);
  });

  it('el visor lee del almacenamiento de su proyecto sin tomarlo', async () => {
    const { alm, editor } = await armar();
    await editor.agregarImagenes('c', 1, [png()]); await editor.esperar();
    const ruta = imgsDe(alm, 'c')[0]!.archivo;
    expect(await editor.almacenDe('c').urlImagen(ruta)).toBe('blob:c|' + ruta);
    expect(await editor.almacenDe('a').urlImagen(ruta)).toBeNull();   // otro proyecto: no la ve
    expect(editor.getSnapshot().tomados.size).toBe(0);
  });

  it('borrar quita la anotación y el archivo de ese proyecto', async () => {
    const { alm, editor } = await armar();
    await editor.agregarImagenes('a', 1, [png()]); await editor.agregarImagenes('b', 1, [png()]); await editor.esperar();
    const ra = imgsDe(alm, 'a')[0]!.archivo;
    expect(await editor.borrarImagen('a', ra)).toBe(true); await editor.esperar();
    expect(imgsDe(alm, 'a')).toEqual([]); expect(imgsDe(alm, 'b').length).toBe(1);
    expect(alm.archivos.has('a|' + ra)).toBe(false); expect([...alm.archivos.keys()].length).toBe(1);
  });

  it('si otra persona tiene el proyecto: se rechaza con aviso y el .md no cambia', async () => {
    const { alm, store, editor, avisos } = await armar({ b: luis(md('Beta')) });
    await store.refrescar();
    const antes = alm.disco.b;
    expect(await editor.agregarImagenes('b', 1, [png()])).toBe(false); await editor.esperar();
    expect(alm.disco.b).toBe(antes);
    expect(alm.archivos.size).toBe(0);   // el archivo guardado de más se borra: no queda huérfano en la carpeta
    expect(avisos.some(m => m.includes('Luis'))).toBe(true);
  });

  it('con el proyecto tomado por ti se guarda, reinicia la inactividad y no crea un paso de deshacer vacío', async () => {
    const { alm, editor } = await armar();
    expect(await editor.tomar('a')).toBe(true);
    await editor.agregarImagenes('a', 1, [png()]); await editor.esperar();
    expect(imgsDe(alm, 'a').length).toBe(1);
    expect(editor.getSnapshot().puedeDeshacer).toBe(false);
    expect(parseMD(alm.disco.a!).candado?.usuario).toBe('Ana');
  });
});
