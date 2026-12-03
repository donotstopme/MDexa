import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { borrarHito, candadoNuevo, fusionar, guardarHito, moverHito, parseMD, restringir, toMD, type Documento } from '@mdexa/core';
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
  const escrituras: string[] = [];
  const alm: AlmacenPortafolios & { disco: typeof disco; escrituras: string[]; permiso: Record<string, boolean> } = {
    disco, escrituras, permiso: {},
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
/** El proyecto con un hito «Entrega» (y, si se pide, uno propio) en su primer negocio */
const conHito = (nombre: string, propio = '') => {
  let d = parseMD(md(nombre));
  const neg = d.actividades[0]!.negocio;
  const r = guardarHito(d, { nombre: 'Entrega', fecha: '2026-11-20', descripcion: '', negocios: [neg], cumplido: '', depende: [] } as never, 'Ana');
  if ('doc' in r) d = r.doc;
  if (propio) { const r2 = guardarHito(d, { nombre: propio, fecha: '2026-12-15', descripcion: '', negocios: [neg], cumplido: '', depende: [] } as never, 'Ana'); if ('doc' in r2) d = r2.doc; }
  return toMD(d);
};
const hitosDe = (alm: { disco: Record<string, string> }, ref: string) => parseMD(alm.disco[ref]!).hitos;

describe('hitos de varios proyectos', () => {
  it('dos proyectos con un hito del mismo nombre se muestran con el proyecto; el nombre real se conserva al restringir', async () => {
    const { editor } = await armar({ a: conHito('Alfa', 'Cierre alfa'), b: conHito('Beta'), c: md('Gamma') });
    const f = editor.getSnapshot().fusion;
    const nombres = f.doc.hitos.map(h => h.nombre).sort();
    expect(nombres).toEqual(['Cierre alfa', 'Entrega (Alfa)', 'Entrega (Beta)']);
    expect(f.doc.hitos.find(h => h.nombre === 'Cierre alfa')!.negocios.every(n => n.startsWith('Alfa › '))).toBe(true);
    expect(restringir(f, 'a').hitos.map(h => h.nombre).sort()).toEqual(['Cierre alfa', 'Entrega']);
    expect(restringir(f, 'b').hitos.map(h => h.nombre)).toEqual(['Entrega']);
    // no se renombra nada en los documentos reales
    expect(editor.docDe('b')!.hitos.map(h => h.nombre)).toEqual(['Entrega']);
  });

  it('un nombre único no lleva paréntesis (aunque el otro proyecto no tenga hitos)', async () => {
    const { editor } = await armar({ a: conHito('Alfa'), b: md('Beta'), c: md('Gamma') });
    expect(editor.getSnapshot().fusion.doc.hitos.map(h => h.nombre)).toEqual(['Entrega']);
  });

  it('mover un hito se aplica al proyecto dueño, lo toma y no toca los otros archivos', async () => {
    const { alm, editor } = await armar({ a: conHito('Alfa'), b: conHito('Beta'), c: md('Gamma') });
    const antes = { a: alm.disco.a, c: alm.disco.c };
    const h = editor.getSnapshot().fusion.origenHito;
    const idB = [...h].find(([, v]) => v.clave === 'b')![1].id;
    expect(await editor.editarEn('b', d => moverHito(d, idB, '2026-11-27', 'Ana'))).toBe(true);
    await editor.esperar();
    expect(hitosDe(alm, 'b')[0]!.fecha).toBe('2026-11-27');
    expect(hitosDe(alm, 'b')[0]!.cambios?.length).toBe(1);
    expect(parseMD(alm.disco.b!).candado?.usuario).toBe('Ana');
    expect(alm.disco.a).toBe(antes.a); expect(alm.disco.c).toBe(antes.c);
    expect(new Set(alm.escrituras)).toEqual(new Set(['b']));
    expect(editor.getSnapshot().fusion.doc.hitos.find(x => x.nombre === 'Entrega (Beta)')!.fecha).toBe('2026-11-27');
    expect(editor.getSnapshot().fusion.doc.hitos.find(x => x.nombre === 'Entrega (Alfa)')!.fecha).toBe('2026-11-20');
  });

  it('crear un hito en un proyecto sin hitos: sólo cambia ese archivo y la columna Hito de sus actividades', async () => {
    const { alm, editor } = await armar({ a: conHito('Alfa'), b: md('Beta'), c: md('Gamma') });
    const antes = { a: alm.disco.a, c: alm.disco.c };
    const neg = editor.docDe('b')!.actividades[0]!.negocio;
    const ok = await editor.editarEn('b', d => { const r = guardarHito(d, { nombre: 'Entrega', fecha: '2026-11-30', descripcion: '', negocios: [neg], cumplido: '', depende: [] } as never, 'Ana'); return 'doc' in r ? r.doc : d; });
    expect(ok).toBe(true); await editor.esperar();
    expect(hitosDe(alm, 'b').map(h => h.nombre)).toEqual(['Entrega']);
    expect(alm.disco.a).toBe(antes.a); expect(alm.disco.c).toBe(antes.c);
    // ahora el nombre se repite y se distingue en la vista
    expect(editor.getSnapshot().fusion.doc.hitos.map(h => h.nombre).sort()).toEqual(['Entrega (Alfa)', 'Entrega (Beta)']);
  });

  it('borrar un hito: sólo en su proyecto; deshacer lo devuelve', async () => {
    const { alm, editor } = await armar({ a: conHito('Alfa'), b: conHito('Beta'), c: md('Gamma') });
    const idA = [...editor.getSnapshot().fusion.origenHito].find(([, v]) => v.clave === 'a')![1].id;
    expect(await editor.editarEn('a', d => borrarHito(d, idA, 'Ana'))).toBe(true); await editor.esperar();
    expect(hitosDe(alm, 'a')).toEqual([]); expect(hitosDe(alm, 'b').length).toBe(1);
    expect(parseMD(alm.disco.a!).actividades.every(x => x.hito === undefined)).toBe(true);
    editor.deshacer(); await editor.esperar();
    expect(hitosDe(alm, 'a').map(h => h.nombre)).toEqual(['Entrega']);
    expect(hitosDe(alm, 'b').length).toBe(1);
  });

  it('proyecto con candado ajeno: el cambio de hito se rechaza, avisa y el archivo queda igual', async () => {
    const { alm, store, editor, avisos } = await armar({ a: conHito('Alfa'), b: luis(conHito('Beta')), c: md('Gamma') });
    await store.refrescar();
    const antes = alm.disco.b;
    const idB = [...editor.getSnapshot().fusion.origenHito].find(([, v]) => v.clave === 'b')![1].id;
    expect(await editor.editarEn('b', d => moverHito(d, idB, '2026-12-31', 'Ana'))).toBe(false);
    expect(alm.disco.b).toBe(antes);
    expect(avisos.some(m => m.includes('No se pudo cambiar «Beta»') && m.includes('Luis'))).toBe(true);
    // el otro proyecto sí se puede
    const idA = [...editor.getSnapshot().fusion.origenHito].find(([, v]) => v.clave === 'a')![1].id;
    expect(await editor.editarEn('a', d => moverHito(d, idA, '2026-12-31', 'Ana'))).toBe(true);
  });

  it('fusionar directamente: ids de hito estables y origen correcto con nombres repetidos', () => {
    const f = fusionar([{ clave: 'x', nombre: 'X', doc: parseMD(conHito('X')) }, { clave: 'y', nombre: 'Y', doc: parseMD(conHito('Y')) }]);
    expect(f.doc.hitos.map(h => h.nombre)).toEqual(['Entrega (X)', 'Entrega (Y)']);
    expect([...f.origenHito.values()].map(v => v.clave)).toEqual(['x', 'y']);
    const g = fusionar([{ clave: 'x', nombre: 'X', doc: parseMD(conHito('X')) }, { clave: 'y', nombre: 'Y', doc: parseMD(conHito('Y')) }], f);
    expect(g.doc.hitos.map(h => h.id)).toEqual(f.doc.hitos.map(h => h.id));
  });
});
