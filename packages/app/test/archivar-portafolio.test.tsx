import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { alertasResumen, bloquesProyectos, exportarPortafolio, leerPortafolioCompartido, parseMD, type Documento } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';
import { EditorPortafolio } from '../src/estado/editorPortafolio';
import { TableroProyectos } from '../src/componentes/portafolio/TableroProyectos';
import { ProveedorProyectos } from '../src/estado/proyectos';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const md = (n: string) => demo.replaceAll('Lanzamiento Portal de Clientes', n);
const orig = (id: string, tipo: 'archivo' | 'carpeta' = 'archivo'): Origen => ({ id, tipo, nombre: tipo === 'carpeta' ? 'Equipo' : id + '.md' });
const HOY = '2026-12-02';
const nada = () => {};

function almacen(guardados: Portafolio[]) {
  const discos: Record<string, string> = { a: md('Alfa'), 'c/b.md': md('Beta'), 'c/g.md': md('Gamma') };
  let reloj = 1;
  const alm = {
    guardados, discos, disponible: () => true,
    listar: async () => alm.guardados, guardar: async (ps: Portafolio[]) => { alm.guardados = JSON.parse(JSON.stringify(ps)); },
    agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async (id: string) => ({ estado: 'ok' as const, proyectos: Object.keys(discos).filter(r => r === id || r.startsWith(id + '/')).map(r => ({ ref: r, origen: id, nombre: r.split('/').pop()! + (r.includes('/') ? '' : '.md'), texto: discos[r]!, modificado: reloj } as ProyectoLeido)) }),
    modificados: async () => ({}), pedirPermiso: async () => true,
    releer: async (ref: string) => (discos[ref] === undefined ? null : ({ ref, origen: ref.split('/')[0], nombre: ref.split('/').pop() + (ref.includes('/') ? '' : '.md'), texto: discos[ref], modificado: reloj } as ProyectoLeido)),
    escribir: async (ref: string, t: string) => { discos[ref] = t; reloj++; }, permisoEscritura: async () => true,
  } as unknown as AlmacenPortafolios & { guardados: Portafolio[]; discos: Record<string, string> };
  return alm;
}
const base = (): Portafolio[] => [{ id: 'p1', nombre: 'Mío', origenes: [orig('a'), orig('c', 'carpeta')], colores: { a: 3, 'c/b.md': 5 } }];
const nombres = (s: StorePortafolios) => s.getSnapshot().proyectos.map(p => p.nombre).sort();

describe('archivar un proyecto del Portafolio (store)', () => {
  it('lo oculta del portafolio visible (proyectos, fusión y nombres) sin quitar el origen, y lo deja en «archivados»', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar();
    expect(nombres(s)).toEqual(['Alfa', 'Beta', 'Gamma']);
    await s.archivar('c/b.md', true);
    const e = s.getSnapshot();
    expect(nombres(s)).toEqual(['Alfa', 'Gamma']);
    expect([...e.fusion.nombres.values()].sort()).toEqual(['Alfa', 'Gamma']);
    expect(e.fusion.doc.actividades.every(a => !a.negocio.startsWith('Beta'))).toBe(true);
    expect(e.archivados.map(p => p.nombre)).toEqual(['Beta']);
    expect(e.portafolios[0]!.origenes).toHaveLength(2);                        // el origen sigue
    expect(alm.guardados[0]!.archivados).toEqual(['c/b.md']);                  // guardado por ref, sólo en el almacén local
    expect(alm.guardados[0]!.colores).toEqual({ a: 3, 'c/b.md': 5 });          // el color elegido no se pierde
    expect(s.esArchivado('c/b.md')).toBe(true); expect(s.esArchivado('a')).toBe(false);
    expect(alm.discos['c/b.md']).toBe(md('Beta'));                             // nada en el .md
  });
  it('desarchivar lo devuelve con su color y sin perder nada; la lista vacía no deja el campo', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar();
    const antes = s.getSnapshot().proyectos.find(p => p.ref === 'c/b.md')!.doc!;
    await s.archivar('c/b.md', true); await s.archivar('c/b.md', false);
    expect(nombres(s)).toEqual(['Alfa', 'Beta', 'Gamma']);
    expect(s.getSnapshot().proyectos.find(p => p.ref === 'c/b.md')!.doc).toEqual(antes);
    expect(s.getSnapshot().archivados).toEqual([]);
    expect('archivados' in alm.guardados[0]!).toBe(false);
    expect(alm.guardados[0]!.colores).toEqual({ a: 3, 'c/b.md': 5 });
  });
  it('datos antiguos sin el campo se leen como «nada archivado» y siguen funcionando', async () => {
    const s = new StorePortafolios(almacen(base())); await s.iniciar();
    expect(s.getSnapshot().archivados).toEqual([]); expect(s.getSnapshot().verArchivados).toBe(false);
  });
  it('lo archivado sobrevive a recargar la aplicación (se lee del almacén local)', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar(); await s.archivar('a', true);
    const otra = new StorePortafolios(alm); await otra.iniciar();
    expect(nombres(otra)).toEqual(['Beta', 'Gamma']); expect(otra.getSnapshot().archivados.map(p => p.nombre)).toEqual(['Alfa']);
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('«Mostrar archivados» los mezcla con los demás y se recuerda; apagarlo los vuelve a ocultar', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } });
    const s = new StorePortafolios(almacen(base())); await s.iniciar(); await s.archivar('a', true);
    s.mostrarArchivados(true);
    expect(nombres(s)).toEqual(['Alfa', 'Beta', 'Gamma']); expect([...s.getSnapshot().fusion.nombres.values()]).toContain('Alfa');
    expect(new StorePortafolios(almacen(base())).getSnapshot().verArchivados).toBe(true);
    s.mostrarArchivados(false);
    expect(nombres(s)).toEqual(['Beta', 'Gamma']);
  });
  it('las alertas, los reportes y el selector sólo ven lo no archivado (y con el interruptor, todo)', async () => {
    const s = new StorePortafolios(almacen(base())); await s.iniciar(); await s.archivar('c/b.md', true);
    const docs = () => new Map(s.getSnapshot().proyectos.filter(p => p.doc).map(p => [p.ref, p.doc as Documento] as const));
    const alertas = () => alertasResumen({ proyectos: s.getSnapshot().proyectos.map(p => ({ ref: p.ref, nombre: p.nombre, doc: p.doc })), actividades: s.getSnapshot().fusion.doc.actividades, hoy: HOY });
    expect(alertas().some(a => a.proyecto === 'Beta')).toBe(false);
    expect(alertas().some(a => a.proyecto === 'Alfa')).toBe(true);
    expect(bloquesProyectos(s.getSnapshot().fusion, docs(), HOY).map(b => b.nombre)).toEqual(['Alfa', 'Gamma']);
    expect(s.vistaDe(s.getSnapshot().portafolios[0]).proyectos.map(p => p.nombre).sort()).toEqual(['Alfa', 'Gamma']);   // lo que lee el selector
    s.mostrarArchivados(true);
    expect(bloquesProyectos(s.getSnapshot().fusion, new Map(s.getSnapshot().proyectos.filter(p => p.doc).map(p => [p.ref, p.doc as Documento] as const)), HOY).map(b => b.nombre)).toEqual(['Alfa', 'Beta', 'Gamma']);
  });
  it('quitar el origen olvida lo archivado de ese origen; el de otros se conserva', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar();
    await s.archivar('a', true); await s.archivar('c/g.md', true);
    await s.quitarOrigen('c');
    expect(alm.guardados[0]!.archivados).toEqual(['a']);
    await s.quitarOrigen('a');
    expect('archivados' in alm.guardados[0]!).toBe(false);
  });
  it('exportar lleva lo archivado por nombre de archivo y importar lo restituye con los ids nuevos', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar();
    await s.archivar('c/b.md', true); await s.archivar('a', true);
    const ex = (await s.exportar(false))!;
    expect(ex.texto).not.toContain('c/b.md');
    const j = JSON.parse(ex.texto);
    expect(j.origenes).toEqual([{ tipo: 'archivo', nombre: 'a.md', colores: { 'a.md': 3 }, archivados: ['a.md'] }, { tipo: 'carpeta', nombre: 'Equipo', colores: { 'b.md': 5 }, archivados: ['b.md'] }]);
    const v = leerPortafolioCompartido(ex.texto); if (!v.ok) throw new Error(v.error);
    const s2 = new StorePortafolios(almacen([])); await s2.iniciar();
    const p = (await s2.importar(v.portafolio, { tipo: 'nuevo', nombre: 'Copia' }))!;
    const [o1, o2] = p.origenes;
    expect([...p.archivados!].sort()).toEqual([o1!.id, `${o2!.id}/b.md`].sort());
    expect(p.colores).toEqual({ [o1!.id]: 3, [`${o2!.id}/b.md`]: 5 });   // el color sigue ahí
  });
  it('un portafolio exportado antes de existir esta función se importa sin archivados', async () => {
    const v = leerPortafolioCompartido(exportarPortafolio({ nombre: 'X', origenes: [orig('a')] })); if (!v.ok) throw new Error(v.error);
    const s = new StorePortafolios(almacen([])); await s.iniciar();
    const p = (await s.importar(v.portafolio, { tipo: 'nuevo', nombre: 'X' }))!;
    expect(p.archivados).toBeUndefined();
  });
});

describe('un archivado no se edita ni toma candado por el Portafolio', () => {
  async function conEditor() {
    const alm = almacen(base()), store = new StorePortafolios(alm); await store.iniciar();
    const avisos: string[] = [];
    const editor = new EditorPortafolio({ almacen: alm, store, usuario: () => 'Ana', latidoMs: 60e3, ui: { confirmar: async () => true, avisar: m => { avisos.push(m); }, pedirUsuario: async () => 'Ana' } });
    return { alm, store, editor, avisos };
  }
  it('con «Mostrar archivados» mezclados, tomarlo se rechaza y el archivo no cambia', async () => {
    const { alm, store, editor, avisos } = await conEditor();
    await store.archivar('a', true); store.mostrarArchivados(true);
    expect(await editor.tomar('a')).toBe(false);
    expect(avisos.some(m => /archivado/.test(m))).toBe(true);
    expect(parseMD(alm.discos.a!).candado).toBeNull();
    expect(alm.discos.a).toBe(md('Alfa'));
  });
  it('un no archivado sí se toma', async () => {
    const { alm, store, editor } = await conEditor();
    await store.archivar('a', true); store.mostrarArchivados(true);
    expect(await editor.tomar('c/g.md')).toBe(true);
    expect(parseMD(alm.discos['c/g.md']!).candado).not.toBeNull();
    await editor.soltarTodos();
  });
  it('el editor ya no ve el archivado en su documento combinado', async () => {
    const { store, editor } = await conEditor();
    await store.archivar('c/b.md', true);
    await store.refrescar();
    await editor.tomar('a');
    expect([...editor.getSnapshot().fusion.nombres.values()].sort()).toEqual(['Alfa', 'Gamma']);
    await editor.soltarTodos();
  });
});

describe('Resumen con archivados (render)', () => {
  const baseP = { origenes: [], hoy: HOY, orden: 'nombre' as const, onOrden: nada, onAbrir: nada, onQuitar: nada, onReconfirmar: nada };
  const pintar = async (accion: (s: StorePortafolios) => Promise<void>, extra: object = {}) => {
    const s = new StorePortafolios(almacen(base())); await s.iniciar(); await accion(s);
    const e = s.getSnapshot();
    return renderToStaticMarkup(<ProveedorProyectos value={new Map([['Alfa', 0], ['Gamma', 1]])}><TableroProyectos {...baseP} origenes={e.origenes} proyectos={e.proyectos} archivados={e.archivados} verArchivados={e.verArchivados}
      onVerArchivados={nada} onArchivar={nada} esArchivado={ref => s.esArchivado(ref)} {...extra} /></ProveedorProyectos>);
  };
  it('cada tarjeta ofrece «Archivar»; la sección «Archivados (n)» no aparece si no hay', async () => {
    const h = await pintar(async () => {});
    expect(h).toContain('Archivar'); expect(h).not.toContain('pf-archivados'); expect(h).not.toContain('Mostrar archivados');
  });
  it('sección plegable «Archivados (n)» con nombre, avance final, «Desarchivar» y «Abrir proyecto»; las tarjetas no incluyen al archivado', async () => {
    const h = await pintar(s => s.archivar('c/b.md', true));
    expect(h).toContain('class="pf-archivados"'); expect(h).toContain('Archivados (1)'); expect(h).not.toMatch(/<details open/);
    expect(h).toMatch(/pf-ar-item[^>]*data-ref="c\/b\.md"/); expect(h).toContain('Avance final'); expect(h).toContain('Desarchivar'); expect(h).toContain('Abrir proyecto');
    expect(h).toContain('Mostrar archivados'); expect(h).toContain('role="switch"');
    expect(h).toContain('<b>2</b><span>proyectos</span>');   // los totales cuentan sólo los visibles
    expect(h.match(/data-ref="c\/b\.md"/g)).toHaveLength(1);
  });
  it('mezclados (interruptor activo): la tarjeta lleva el sello «Archivado», «Desarchivar» y ya no se ofrece editarla', async () => {
    const h = await pintar(async s => { await s.archivar('c/b.md', true); s.mostrarArchivados(true); });
    expect(h).toContain('pf-archivada'); expect(h).toContain('pf-sello'); expect(h).toContain('Desarchivar');
    expect(h).not.toContain('pf-archivados'); expect(h).toContain('checked=""');
    const tarjeta = h.slice(h.indexOf('pf-archivada'), h.indexOf('</article>', h.indexOf('pf-archivada')));
    expect(tarjeta).not.toContain('Tomar'); expect(tarjeta).not.toContain('Editar meta'); expect(tarjeta).not.toContain('Nuevo sprint');
  });
  it('si el único proyecto queda archivado, el Resumen explica qué pasa y cómo seguir', async () => {
    const s = new StorePortafolios(almacen([{ id: 'p1', nombre: 'Uno', origenes: [orig('a')] }])); await s.iniciar(); await s.archivar('a', true);
    const e = s.getSnapshot();
    const h = renderToStaticMarkup(<TableroProyectos {...baseP} origenes={e.origenes} proyectos={e.proyectos} archivados={e.archivados} onVerArchivados={nada} onArchivar={nada} />);
    expect(h).toContain('Todos los proyectos están archivados'); expect(h).toContain('Mostrar archivados'); expect(h).toContain('Archivados (1)');
    expect(h).not.toContain('Los orígenes elegidos no tienen archivos');
  });
});
