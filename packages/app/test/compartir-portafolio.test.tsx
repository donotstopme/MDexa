import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { candadoNuevo, coloresDeFusion, conMeta, documentoNuevo, exportarPortafolio, leerPortafolioCompartido, parseMD, toMD } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio, ProyectoLeido, ResultadoProyectoNuevo } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';
import { EditorPortafolio } from '../src/estado/editorPortafolio';
import { TableroProyectos } from '../src/componentes/portafolio/TableroProyectos';
import { DialogoExportarPortafolio, DialogoImportarPortafolio } from '../src/componentes/portafolio/DialogosCompartir';
import { crearPortafoliosEscritorio } from '../src/almacenamiento/portafolios-escritorio';
import { ProveedorProyectos } from '../src/estado/proyectos';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const md = (n: string) => demo.replaceAll('Lanzamiento Portal de Clientes', n);
const orig = (id: string, tipo: 'archivo' | 'carpeta' = 'archivo'): Origen => ({ id, tipo, nombre: tipo === 'carpeta' ? 'Equipo' : id + '.md' });

/** Almacén falso con lo nuevo: pistas, reconectar y crear proyecto */
function almacen(guardados: Portafolio[], extra: Partial<AlmacenPortafolios> = {}) {
  const discos: Record<string, string> = { a: md('Alfa'), 'c/b.md': md('Beta'), 'z': md('Zeta') };
  let reloj = 1;
  const alm = {
    guardados, discos, creados: [] as { nombre: string; carpeta: string | null }[], disponible: () => true,
    listar: async () => alm.guardados, guardar: async (ps: Portafolio[]) => { alm.guardados = JSON.parse(JSON.stringify(ps)); },
    agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async (id: string) => ({ estado: 'ok' as const, proyectos: Object.keys(discos).filter(r => r === id || r.startsWith(id + '/')).map(r => ({ ref: r, origen: id, nombre: r.split('/').pop()!.replace(/^([^.]*)$/, '$1.md'), texto: discos[r]!, modificado: reloj }) as ProyectoLeido) }),
    modificados: async () => ({}), pedirPermiso: async () => true,
    releer: async (ref: string) => (discos[ref] === undefined ? null : ({ ref, origen: ref.split('/')[0], nombre: ref.split('/').pop() + (ref.includes('/') ? '' : '.md'), texto: discos[ref], modificado: reloj } as ProyectoLeido)),
    escribir: async (ref: string, t: string) => { discos[ref] = t; reloj++; }, permisoEscritura: async () => true,
    ...extra,
  } as unknown as AlmacenPortafolios & { guardados: Portafolio[]; discos: Record<string, string>; creados: { nombre: string; carpeta: string | null }[] };
  return alm;
}
const base = (): Portafolio[] => [{ id: 'p1', nombre: 'Mío', origenes: [orig('a'), orig('c', 'carpeta')], colores: { a: 3, 'c/b.md': 5 } }];

describe('exportar e importar un portafolio (store)', () => {
  it('exporta sin ids locales y con el color de cada proyecto; con rutas sólo si se piden', async () => {
    const alm = almacen(base(), { pistas: async ids => Object.fromEntries(ids.map(i => [i, '/ruta/' + i])) }), s = new StorePortafolios(alm);
    await s.iniciar();
    expect(s.puedeRutas).toBe(true);
    const sin = await s.exportar(false), con = await s.exportar(true);
    expect(sin!.archivo).toBe('mio.mdexa-portafolio.json');
    const j = JSON.parse(sin!.texto);
    expect(j.origenes).toEqual([{ tipo: 'archivo', nombre: 'a.md', colores: { 'a.md': 3 } }, { tipo: 'carpeta', nombre: 'Equipo', colores: { 'b.md': 5 } }]);
    expect(JSON.parse(con!.texto).origenes.map((o: { pista: string }) => o.pista)).toEqual(['/ruta/a', '/ruta/c']);
  });

  it('importar crea un portafolio con orígenes «por reconectar», sus colores y sin leer nada del equipo', async () => {
    const viaje = leerPortafolioCompartido(exportarPortafolio({ nombre: 'Equipo X', origenes: [orig('a'), orig('c', 'carpeta')], colores: { a: 3, 'c/b.md': 5 } }, { c: '/mnt/red/Equipo' }));
    if (!viaje.ok) throw new Error(viaje.error);
    const alm = almacen([]), s = new StorePortafolios(alm); await s.iniciar();
    const p = (await s.importar(viaje.portafolio, { tipo: 'nuevo', nombre: 'Equipo X' }))!;
    expect(p.nombre).toBe('Equipo X');
    expect(p.origenes.every(o => o.porReconectar)).toBe(true);
    expect(p.origenes[1]!.pista).toBe('/mnt/red/Equipo');
    expect(p.colores).toEqual({ [p.origenes[0]!.id]: 3, [`${p.origenes[1]!.id}/b.md`]: 5 });
    expect(alm.guardados).toHaveLength(1);
    const v = s.getSnapshot();
    expect(v.activoId).toBe(p.id); expect(v.origenes.map(o => o.estado)).toEqual(['reconectar', 'reconectar']); expect(v.proyectos).toHaveLength(0);
  });

  it('con el mismo nombre se crea otro con nombre único; reemplazar sólo ocurre si se pide', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar();
    const c = { nombre: 'Mío', origenes: [{ tipo: 'archivo' as const, nombre: 'q.md' }] };
    const nuevo = (await s.importar(c, { tipo: 'nuevo', nombre: 'Mío' }))!;
    expect(nuevo.nombre).toBe('Mío (2)'); expect(alm.guardados.map(p => p.nombre)).toEqual(['Mío', 'Mío (2)']);
    expect(alm.guardados[0]!.origenes).toHaveLength(2);                                   // el existente no se tocó
    const rep = (await s.importar(c, { tipo: 'reemplazar', id: 'p1' }))!;
    expect(rep.id).toBe('p1'); expect(alm.guardados.find(p => p.id === 'p1')!.origenes.map(o => o.nombre)).toEqual(['q.md']);
    expect(alm.guardados.find(p => p.id === 'p1')!.colores).toBeUndefined();
    expect(await s.importar(c, { tipo: 'reemplazar', id: 'no-existe' })).toBeNull();
  });

  it('reconectar: elige el archivo, conserva el color y el proyecto aparece; si el nombre no coincide no cambia nada', async () => {
    const alm = almacen([], {
      reconectar: async o => (o.nombre === 'z.md' ? { origen: { id: 'z', tipo: 'archivo', nombre: 'z.md' } } : o.nombre === 'raro.md' ? { aviso: 'Elegiste «x.md»' } : null),
    });
    const s = new StorePortafolios(alm); await s.iniciar();
    const p = (await s.importar({ nombre: 'Viaje', origenes: [{ tipo: 'archivo', nombre: 'z.md', colores: { 'z.md': 7 } }, { tipo: 'archivo', nombre: 'raro.md' }, { tipo: 'archivo', nombre: 'otro.md' }] }, { tipo: 'nuevo', nombre: 'Viaje' }))!;
    const [oz, or, oo] = p.origenes;
    expect(await s.reconectar(or!.id)).toEqual({ ok: false, aviso: 'Elegiste «x.md»' });
    expect(await s.reconectar(oo!.id)).toEqual({ ok: false });                           // cancelado
    expect(s.getSnapshot().origenes.map(o => o.estado)).toEqual(['reconectar', 'reconectar', 'reconectar']);
    expect(await s.reconectar(oz!.id)).toEqual({ ok: true });
    const v = s.getSnapshot();
    expect(v.portafolios[0]!.origenes.map(o => o.id)).toEqual(['z', or!.id, oo!.id]);
    expect(v.portafolios[0]!.origenes[0]).toEqual({ id: 'z', tipo: 'archivo', nombre: 'z.md' });   // ya no es pendiente
    expect(v.portafolios[0]!.colores).toEqual({ z: 7 });
    expect(v.proyectos.map(x => x.nombre)).toEqual(['Zeta']);
    expect(alm.guardados[0]!.colores).toEqual({ z: 7 });
    expect(await s.reconectar('z')).toEqual({ ok: false });                               // ya no está pendiente
  });
});

describe('nuevo proyecto desde el Portafolio', () => {
  const doc = (n: string) => documentoNuevo({ proyecto: n, inicio: '2026-01-01', fin: '2026-06-30' });
  const conCrear = (r: (p: { nombre: string; texto: string; carpeta: string | null }) => ResultadoProyectoNuevo | null) => {
    const alm = almacen(base(), {});
    alm.crearProyecto = async p => { alm.creados.push({ nombre: p.nombre, carpeta: p.carpeta }); const x = r(p); if (x?.nombre && !x.existe) alm.discos[p.carpeta ? `${p.carpeta}/${x.nombre}` : x.origen!.id] = p.texto; return x; };
    return alm;
  };

  it('en la carpeta del portafolio: nombre seguro, archivo libre (sin candado) y aparece en el Resumen', async () => {
    let texto = '';
    const alm = conCrear(p => { texto = p.texto; return { nombre: p.nombre }; }), s = new StorePortafolios(alm); await s.iniciar();
    const r = await s.crearProyecto(doc('Ñandú: Nuevo/Proyecto'), 'c');
    expect(r).toMatchObject({ ok: true, archivo: 'nandu-nuevo-proyecto.md', ref: 'c/nandu-nuevo-proyecto.md' });
    expect(alm.creados).toEqual([{ nombre: 'nandu-nuevo-proyecto.md', carpeta: 'c' }]);
    expect(parseMD(texto).candado).toBeNull(); expect(parseMD(texto).meta.proyecto).toBe('Ñandú: Nuevo/Proyecto');
    expect(s.getSnapshot().proyectos.map(p => p.nombre)).toContain('Ñandú: Nuevo/Proyecto');
  });

  it('fuera de una carpeta (selector de guardar): se agrega como origen archivo', async () => {
    const alm = conCrear(p => ({ nombre: p.nombre, origen: { id: 'nuevo1', tipo: 'archivo', nombre: p.nombre } })), s = new StorePortafolios(alm); await s.iniciar();
    const r = await s.crearProyecto(doc('Suelto'), null);
    expect(r).toMatchObject({ ok: true, ref: 'nuevo1' });
    expect(alm.guardados[0]!.origenes.map(o => o.id)).toEqual(['a', 'c', 'nuevo1']);
    expect(s.getSnapshot().proyectos.map(p => p.nombre)).toContain('Suelto');
  });

  it('un archivo que ya existe no se pisa: se avisa (lo conoce el portafolio o lo dice el almacén)', async () => {
    const alm = conCrear(p => ({ existe: true, nombre: p.nombre })), s = new StorePortafolios(alm); await s.iniciar();
    const sabido = await s.crearProyecto(doc('B'), 'c');                                  // «b.md» ya está en la carpeta
    expect(sabido.ok).toBe(false); expect(sabido.aviso).toContain('b.md'); expect(alm.creados).toEqual([]);
    const dicho = await s.crearProyecto(doc('Otro'), 'c');
    expect(dicho.ok).toBe(false); expect(dicho.aviso).toContain('no se tocó'); expect(alm.creados).toHaveLength(1);
    expect(s.getSnapshot().proyectos.map(p => p.nombre)).not.toContain('Otro');
  });

  it('cancelar el diálogo no es un error; un fallo del almacén da un mensaje claro', async () => {
    const s = new StorePortafolios(conCrear(() => null)); await s.iniciar();
    expect(await s.crearProyecto(doc('X'), null)).toEqual({ ok: false, cancelado: true });
    const alm = almacen(base()); alm.crearProyecto = async () => { throw new Error('Sin permiso para escribir ahí'); };
    const s2 = new StorePortafolios(alm); await s2.iniciar();
    expect((await s2.crearProyecto(doc('X'), 'c')).aviso).toBe('No se pudo crear el proyecto: Sin permiso para escribir ahí');
    const sin = new StorePortafolios(almacen(base())); await sin.iniciar();             // un almacén sin esta función
    expect((await sin.crearProyecto(doc('X'), 'c')).ok).toBe(false);
  });
});

describe('editar la meta de un proyecto desde el Portafolio', () => {
  async function armar(disco: Record<string, string>, colores: Record<string, number>) {
    const alm = almacen([{ id: 'p1', nombre: 'P', origenes: [orig('a'), orig('z')], colores }]);
    Object.assign(alm.discos, disco);
    const store = new StorePortafolios(alm); await store.iniciar();
    const avisos: string[] = [];
    const editor = new EditorPortafolio({ almacen: alm, store, usuario: () => 'Ana', latidoMs: 60e3, ui: { confirmar: async () => true, avisar: m => { avisos.push(m); }, pedirUsuario: async () => 'Ana' } });
    return { alm, store, editor, avisos };
  }
  it('renombrar actualiza el nombre fusionado y conserva el color elegido (la clave es el ref, no el nombre)', async () => {
    const { alm, store, editor } = await armar({}, { a: 4 });
    expect(coloresDeFusion(editor.getSnapshot().fusion, store.getSnapshot().portafolios[0]!.colores).get('Alfa')).toBe(4);
    const ok = await editor.editarMeta('a', d => conMeta(d, { proyecto: 'Alfa Renombrado', inicio: '2026-02-01', fin: '2026-09-30' }, 'Ana'));
    expect(ok).toBe(true);
    const f = editor.getSnapshot().fusion;
    expect(store.getSnapshot().proyectos.find(p => p.ref === 'a')!.nombre).toBe('Alfa Renombrado');   // tarjetas, selector y migas
    expect(f.nombres.get('a')).toBe('Alfa Renombrado');
    expect(coloresDeFusion(f, store.getSnapshot().portafolios[0]!.colores).get('Alfa Renombrado')).toBe(4);
    expect(coloresDeFusion(f, store.getSnapshot().portafolios[0]!.colores).has('Alfa')).toBe(false);
    const d = parseMD(alm.discos.a!);
    expect(d.meta.proyecto).toBe('Alfa Renombrado'); expect(d.meta.inicio).toBe('2026-02-01'); expect(d.meta.fin).toBe('2026-09-30');
    expect(alm.guardados[0]!.colores).toEqual({ a: 4 });                                   // la elección sigue guardada con el mismo ref
    expect(parseMD(alm.discos.z!).meta.proyecto).toBe('Zeta');                              // el otro proyecto no se tocó
  });
  it('entra al deshacer único', async () => {
    const { alm, editor } = await armar({}, {});
    await editor.editarEn('a', d => conMeta(d, { proyecto: 'Otro nombre', inicio: '2026-02-01', fin: '2026-09-30' }, 'Ana'));
    expect(editor.getSnapshot().puedeDeshacer).toBe(true);
    await editor.deshacer(); await editor.esperar();
    expect(parseMD(alm.discos.a!).meta.proyecto).toBe('Alfa');
    expect(editor.getSnapshot().fusion.nombres.get('a')).toBe('Alfa');
  });
  it('si otra persona edita el proyecto, no se cambia nada y devuelve false (el formulario conserva lo escrito)', async () => {
    const { alm, editor, avisos } = await armar({}, {});
    alm.discos.a = toMD({ ...parseMD(alm.discos.a!), candado: candadoNuevo(null, 'Luis') });
    await editor.getSnapshot();
    const antes = alm.discos.a;
    const ok = await editor.editarEn('a', d => conMeta(d, { proyecto: 'Nuevo', inicio: '2026-02-01', fin: '2026-09-30' }, 'Ana'));
    expect(ok).toBe(false); expect(alm.discos.a).toBe(antes);
    expect(avisos.some(m => m.includes('No se pudo cambiar'))).toBe(true);
  });
});

describe('piezas visuales', () => {
  const sinTodo = () => {};
  it('un origen importado se muestra «por reconectar» con su botón y la ruta de ayuda', () => {
    const o = { origen: { id: 'i1', tipo: 'carpeta' as const, nombre: 'Equipo', porReconectar: true, pista: '/mnt/red/Equipo' }, estado: 'reconectar' as const, proyectos: [] };
    const h = renderToStaticMarkup(<ProveedorProyectos value={null}><TableroProyectos proyectos={[]} origenes={[o]} hoy="2026-11-06" orden="nombre" onOrden={sinTodo} onAbrir={sinTodo} onQuitar={sinTodo} onReconfirmar={sinTodo} onReconectar={sinTodo} /></ProveedorProyectos>);
    expect(h).toContain('Por reconectar'); expect(h).toContain('Elegir carpeta…'); expect(h).toContain('/mnt/red/Equipo'); expect(h).toContain('role="alert"');
  });
  it('exportar: la casilla de rutas sólo existe donde hay rutas (escritorio)', () => {
    const con = renderToStaticMarkup(<DialogoExportarPortafolio nombre="Mío" origenes={2} rutasDisponibles onExportar={sinTodo} onCerrar={sinTodo} />);
    const sin = renderToStaticMarkup(<DialogoExportarPortafolio nombre="Mío" origenes={2} rutasDisponibles={false} onExportar={sinTodo} onCerrar={sinTodo} />);
    expect(con).toContain('type="checkbox"'); expect(sin).not.toContain('type="checkbox"'); expect(sin).toContain('2 orígenes');
  });
  it('importar: pide el archivo con un campo accesible y no ofrece importar hasta validarlo', () => {
    const h = renderToStaticMarkup(<DialogoImportarPortafolio portafolios={[]} onImportar={sinTodo} onCerrar={sinTodo} />);
    expect(h).toContain('type="file"'); expect(h).toContain('Archivo de portafolio'); expect(h).toMatch(/<button[^>]*disabled[^>]*>.*Importar/s);
  });
});

describe('almacén de escritorio: compartir y crear (la página sólo manda ids, nombres y una pista)', () => {
  const api = (portafolio: Record<string, unknown>) => ({ portafolio } as never);
  const local = { get: async () => undefined, set: async () => {} } as never;
  it('reconectar manda sólo tipo, nombre y pista; un nombre distinto da un aviso traducible y no registra nada', async () => {
    const llamadas: unknown[] = [];
    const alm = crearPortafoliosEscritorio(api({
      reconectar: async (o: unknown) => { llamadas.push(o); return (o as { nombre: string }).nombre === 'x.md' ? { elegido: 'y.md' } : { origen: { id: 'nuevo', tipo: 'carpeta', nombre: 'Equipo' } }; },
      pistas: async (ids: string[]) => Object.fromEntries(ids.map(i => [i, '/r/' + i])),
    }), local);
    expect(await alm.reconectar!({ tipo: 'archivo', nombre: 'x.md', pista: '/mnt/x.md' })).toEqual({ aviso: 'Elegiste «y.md», pero el portafolio esperaba «x.md».' });
    expect(await alm.reconectar!({ tipo: 'carpeta', nombre: 'Equipo' })).toEqual({ origen: { id: 'nuevo', tipo: 'carpeta', nombre: 'Equipo' } });
    expect(llamadas).toEqual([{ tipo: 'archivo', nombre: 'x.md', pista: '/mnt/x.md' }, { tipo: 'carpeta', nombre: 'Equipo' }]);
    expect(await alm.pistas!(['a'])).toEqual({ a: '/r/a' });
  });
  it('crear proyecto pasa nombre, texto y la carpeta (id) y limpia el mensaje de error del IPC', async () => {
    let args: unknown[] = [];
    const alm = crearPortafoliosEscritorio(api({ crear: async (...a: unknown[]) => { args = a; if (a[0] === 'malo.md') throw new Error("Error invoking remote method 'portafolio:crear': Error: Datos no válidos"); return { nombre: String(a[0]) }; } }), local);
    expect(await alm.crearProyecto!({ nombre: 'a.md', texto: 'T', carpeta: 'c1' })).toEqual({ nombre: 'a.md' });
    expect(args).toEqual(['a.md', 'T', 'c1']);
    await expect(alm.crearProyecto!({ nombre: 'malo.md', texto: 'T', carpeta: null })).rejects.toThrow('Datos no válidos');
  });
});
