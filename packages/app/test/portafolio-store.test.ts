import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseMD } from '@mdexa/core';
import type { AlmacenPortafolios, EstadoOrigen, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8');
const md = (nombre: string) => demo.replaceAll('Lanzamiento Portal de Clientes', nombre);

/** Almacén falso en memoria: `disco` = archivos por ref; cada origen dice qué refs contiene */
function falso(origenes: Record<string, { tipo: 'archivo' | 'carpeta'; refs: string[]; estado?: EstadoOrigen }>, disco: Record<string, { texto: string; mod: number }>, guardados: Portafolio[] = []) {
  const llamadas = { leer: [] as string[], modificados: [] as string[][] };
  const alm: AlmacenPortafolios & { llamadas: typeof llamadas; disco: typeof disco; origenes: typeof origenes; guardados: Portafolio[]; quitados: string[]; ofrecer: Origen[] | null } = {
    llamadas, disco, origenes, guardados, quitados: [], ofrecer: null,
    disponible: () => true,
    listar: async () => alm.guardados,
    guardar: async ps => { alm.guardados = ps; },
    agregarArchivos: async () => alm.ofrecer,
    agregarCarpeta: async () => alm.ofrecer?.[0] ?? null,
    quitarOrigen: async id => { alm.quitados.push(id); },
    leer: async id => {
      llamadas.leer.push(id);
      const o = alm.origenes[id];
      if (!o) return { estado: 'falta', proyectos: [] };
      if (o.estado && o.estado !== 'ok') return { estado: o.estado, proyectos: [] };
      const proyectos: ProyectoLeido[] = o.refs.filter(r => alm.disco[r]).map(r => ({ ref: r, origen: id, nombre: r.split('/').pop()!, texto: alm.disco[r]!.texto, modificado: alm.disco[r]!.mod }));
      return { estado: 'ok', proyectos };
    },
    modificados: async refs => { llamadas.modificados.push(refs); return Object.fromEntries(refs.filter(r => alm.disco[r]).map(r => [r, alm.disco[r]!.mod])); },
    pedirPermiso: async id => { const o = alm.origenes[id]; if (o) o.estado = 'ok'; return true; },
    releer: async ref => (alm.disco[ref] ? { ref, origen: ref.split('/')[0], nombre: ref.split('/').pop()!, texto: alm.disco[ref]!.texto, modificado: alm.disco[ref]!.mod } : null),
    escribir: async (ref, texto) => { if (!alm.disco[ref]) throw new Error('no existe'); alm.disco[ref]!.texto = texto; },
    permisoEscritura: async () => true,
  };
  return alm;
}
const orig = (id: string, tipo: 'archivo' | 'carpeta' = 'archivo'): Origen => ({ id, tipo, nombre: id });

describe('StorePortafolios', () => {
  const base = () => falso(
    { a: { tipo: 'archivo', refs: ['a'] }, c: { tipo: 'carpeta', refs: ['c/b.md', 'c/d.md'] } },
    { a: { texto: md('Alfa'), mod: 1 }, 'c/b.md': { texto: md('Beta'), mod: 1 }, 'c/d.md': { texto: md('Delta'), mod: 1 } },
    [{ id: 'p1', nombre: 'Mío', origenes: [orig('a'), orig('c', 'carpeta')] }],
  );

  it('carga el portafolio, interpreta cada archivo y fusiona con prefijo «Proyecto › Negocio»', async () => {
    const s = new StorePortafolios(base());
    await s.iniciar();
    const e = s.getSnapshot();
    expect(e.listo).toBe(true); expect(e.activoId).toBe('p1');
    expect(e.proyectos.map(p => p.nombre)).toEqual(['Alfa', 'Beta', 'Delta']);
    expect(e.fusion.doc.actividades.length).toBe(3 * parseMD(demo).actividades.length);
    expect(e.fusion.doc.actividades[0]!.negocio.startsWith('Alfa › ')).toBe(true);
    expect([...e.fusion.origen.values()].map(o => o.clave)).toContain('c/d.md');
    expect(e.ultimaLectura).not.toBeNull();
  });

  it('auto-refresco: pregunta por fechas y sólo relee el origen que cambió; lo demás conserva su objeto', async () => {
    const a = base(), s = new StorePortafolios(a);
    await s.iniciar();
    const antes = s.getSnapshot(), fusionAntes = antes.fusion;
    a.llamadas.leer.length = 0;
    await s.refrescarCambios();                       // nada cambió
    expect(a.llamadas.leer).toEqual([]); expect(a.llamadas.modificados.at(-1)).toEqual(['a', 'c/b.md', 'c/d.md']);
    expect(s.getSnapshot().fusion).toBe(fusionAntes);
    a.disco['c/d.md'] = { texto: md('Delta 2'), mod: 2 };
    await s.refrescarCambios();
    expect(a.llamadas.leer).toEqual(['c']);           // sólo la carpeta que cambió
    const e = s.getSnapshot();
    expect(e.proyectos.map(p => p.nombre)).toEqual(['Alfa', 'Beta', 'Delta 2']);
    expect(e.proyectos[0]).toBe(antes.proyectos[0]); expect(e.proyectos[1]).toBe(antes.proyectos[1]);   // sin reinterpretar
    expect(e.fusion).not.toBe(fusionAntes);
  });

  it('un archivo que modificados() omite no se marca como perdido', async () => {
    const a = base(), s = new StorePortafolios(a);
    await s.iniciar();
    a.modificados = async () => ({});
    await s.refrescarCambios();
    const e = s.getSnapshot();
    expect(e.origenes.every(o => o.estado === 'ok')).toBe(true); expect(e.proyectos.length).toBe(3);
  });

  it('cada 4 ciclos vuelve a listar las carpetas y recoge archivos nuevos', async () => {
    const a = base(), s = new StorePortafolios(a);
    await s.iniciar();
    a.origenes.c!.refs.push('c/nuevo.md'); a.disco['c/nuevo.md'] = { texto: md('Nuevo'), mod: 5 };
    for (let i = 0; i < 3; i++) await s.refrescarCambios();
    expect(s.getSnapshot().proyectos.length).toBe(3);
    await s.refrescarCambios();
    expect(s.getSnapshot().proyectos.map(p => p.nombre)).toContain('Nuevo');
  });

  it('origen en «permiso»: no tira a los demás, conserva lo último visto y se recupera al reconfirmar', async () => {
    const a = base(); a.origenes.c!.estado = 'permiso';
    const s = new StorePortafolios(a);
    await s.iniciar();
    let e = s.getSnapshot();
    expect(e.origenes.find(o => o.origen.id === 'c')!.estado).toBe('permiso');
    expect(e.proyectos.map(p => p.nombre)).toEqual(['Alfa']);
    expect(await s.reconfirmar('c')).toBe(true);
    e = s.getSnapshot();
    expect(e.origenes.find(o => o.origen.id === 'c')!.estado).toBe('ok'); expect(e.proyectos.length).toBe(3);
  });

  it('origen que falta: estado «falta»; el auto-refresco lo reintenta y vuelve a «ok»', async () => {
    const a = base(); a.origenes.a!.estado = 'falta';
    const s = new StorePortafolios(a);
    await s.iniciar();
    expect(s.getSnapshot().origenes[0]!.estado).toBe('falta');
    a.origenes.a!.estado = 'ok';
    await s.refrescarCambios();
    expect(s.getSnapshot().origenes[0]!.estado).toBe('ok'); expect(s.getSnapshot().proyectos.map(p => p.nombre)).toContain('Alfa');
  });

  it('un archivo suelto que no es de MDexa aparece como proyecto con error y no bloquea a los demás', async () => {
    const a = base(); a.disco.a = { texto: '# apuntes\nnada que ver', mod: 1 };
    const s = new StorePortafolios(a);
    await s.iniciar();
    const e = s.getSnapshot(), malo = e.proyectos.find(p => p.ref === 'a')!;
    expect(malo.doc).toBeNull(); expect(malo.error).toMatch(/MDexa/);
    expect(e.proyectos.filter(p => p.doc).length).toBe(2); expect(e.nombres.has('a')).toBe(false);
  });

  it('el mismo archivo suelto y dentro de una carpeta se muestra una vez', async () => {
    const a = falso(
      { s: { tipo: 'archivo', refs: ['s'] }, c: { tipo: 'carpeta', refs: ['c/x.md'] } },
      { s: { texto: md('Igual'), mod: 1 }, 'c/x.md': { texto: md('Igual'), mod: 1 } },
      [{ id: 'p', nombre: 'P', origenes: [orig('s'), orig('c', 'carpeta')] }]);
    // el archivo suelto se llama igual que el de la carpeta
    a.origenes.s!.refs = ['s']; a.disco.s = { texto: md('Igual'), mod: 1 };
    const leer = a.leer; a.leer = async id => { const r = await leer(id); return { ...r, proyectos: r.proyectos.map(p => (p.ref === 's' ? { ...p, nombre: 'x.md' } : p)) }; };
    const s = new StorePortafolios(a);
    await s.iniciar();
    expect(s.getSnapshot().proyectos.length).toBe(1);
  });

  it('crear, renombrar, elegir y eliminar portafolios; agregar y quitar orígenes; se guarda cada cambio', async () => {
    const a = falso({ n: { tipo: 'archivo', refs: ['n'] } }, { n: { texto: md('Nuevo'), mod: 1 } });
    const s = new StorePortafolios(a);
    await s.iniciar();
    expect(s.getSnapshot().portafolios).toEqual([]);
    a.ofrecer = [orig('n')];
    expect(await s.agregarArchivos()).toBe(1);        // sin portafolio: crea «Mi portafolio»
    expect(s.getSnapshot().portafolios.length).toBe(1); expect(a.guardados[0]!.origenes.map(o => o.id)).toEqual(['n']);
    expect(s.getSnapshot().proyectos.map(p => p.nombre)).toEqual(['Nuevo']);
    const p2 = await s.crear('Otro');
    expect(s.getSnapshot().activoId).toBe(p2.id); expect(s.getSnapshot().proyectos).toEqual([]);
    await s.renombrar(p2.id, '  Segundo ');
    expect(s.getSnapshot().portafolios.find(p => p.id === p2.id)!.nombre).toBe('Segundo');
    await s.elegir(s.getSnapshot().portafolios[0]!.id);
    expect(s.getSnapshot().proyectos.length).toBe(1);
    await s.quitarOrigen('n');
    expect(s.getSnapshot().proyectos).toEqual([]); expect(a.quitados).toContain('n');
    await s.eliminar(p2.id);
    expect(s.getSnapshot().portafolios.length).toBe(1);
  });

  it('un origen compartido por dos portafolios no se olvida al quitarlo de uno', async () => {
    const a = falso({ n: { tipo: 'archivo', refs: ['n'] } }, { n: { texto: md('N'), mod: 1 } },
      [{ id: 'p1', nombre: 'Uno', origenes: [orig('n')] }, { id: 'p2', nombre: 'Dos', origenes: [orig('n')] }]);
    const s = new StorePortafolios(a);
    await s.iniciar();
    await s.quitarOrigen('n');
    expect(a.quitados).toEqual([]);
    await s.elegir('p2'); await s.quitarOrigen('n');
    expect(a.quitados).toEqual(['n']);
  });

  it('notifica a los suscriptores', async () => {
    const s = new StorePortafolios(base()), f = vi.fn();
    s.subscribe(f);
    await s.iniciar();
    expect(f).toHaveBeenCalled();
  });
});
