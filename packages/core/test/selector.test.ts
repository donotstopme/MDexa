import { describe, expect, it } from 'vitest';
import { candadoDe, claveProyecto, construirSelector, filasVisibles, migasDe, teclaArbol, type EntradaSelector, type PortafolioSel, type ProyectoSel } from '../src';

const libre = { estado: 'libre' as const, persona: '' };
const py = (ref: string, nombre: string, archivo = ref.split('/').pop()! + '.md', extra: Partial<ProyectoSel> = {}): ProyectoSel => ({ ref, nombre, archivo, error: false, candado: libre, ...extra });
const A: PortafolioSel = { id: 'a', nombre: 'Portafolio A', origenes: [{ id: 'c', nombre: 'Carpeta', tipo: 'carpeta', estado: 'ok' }], proyectos: [py('c/p321', 'Proyecto 321'), py('c/p123', 'Proyecto 123')] };
const B: PortafolioSel = { id: 'b', nombre: 'Portafolio B', origenes: [{ id: 'f', nombre: 'p456.md', tipo: 'archivo', estado: 'ok' }], proyectos: [py('f', 'Proyecto 456', 'p456.md')] };
const base = (x: Partial<EntradaSelector> = {}): EntradaSelector => ({ portafolios: [A, B], recientes: [], abierto: null, enPortafolio: '', origen: null, ...x });

describe('construirSelector: árbol', () => {
  it('portafolios en su orden, con cuenta y proyectos (incluidos los de carpetas) ordenados por nombre', () => {
    const a = construirSelector(base());
    expect(a.portafolios.map(p => [p.nombre, p.cuenta])).toEqual([['Portafolio A', 2], ['Portafolio B', 1]]);
    expect(a.portafolios[0]!.proyectos.map(p => p.nombre)).toEqual(['Proyecto 123', 'Proyecto 321']);
    expect(a.migas).toBeNull(); expect(a.actual).toBe('');
  });
  it('sin portafolios sólo quedan los recientes', () => {
    const a = construirSelector(base({ portafolios: [], recientes: [{ indice: 0, nombre: 'x.md', proyecto: 'Equis', actual: false }] }));
    expect(a.portafolios).toEqual([]); expect(a.recientes.map(r => r.titulo)).toEqual(['Equis']);
  });
  it('los recientes que ya están en un portafolio no se repiten; el nombre cae al archivo si no hay proyecto', () => {
    const a = construirSelector(base({ recientes: [
      { indice: 0, nombre: 'p123.md', proyecto: 'Proyecto 123', actual: false }, { indice: 1, nombre: 'suelto.md', proyecto: '', actual: false }, { indice: 2, nombre: 'p123.md', proyecto: 'Otro nombre', actual: false }] }));
    expect(a.recientes.map(r => [r.indice, r.titulo])).toEqual([[1, 'suelto'], [2, 'Otro nombre']]);
  });
  it('un portafolio sin leer o con orígenes sin permiso o ausentes lo avisa', () => {
    const c: PortafolioSel = { id: 'c', nombre: 'C', sinLeer: true, proyectos: [], origenes: [{ id: 'x', nombre: 'Red', tipo: 'carpeta', estado: 'falta' }, { id: 'y', nombre: 'y.md', tipo: 'archivo', estado: 'permiso' }, { id: 'z', nombre: 'z.md', tipo: 'archivo', estado: 'ok' }] };
    const n = construirSelector(base({ portafolios: [c] })).portafolios[0]!;
    expect(n.sinLeer).toBe(true); expect(n.avisos).toEqual([{ origen: 'Red', estado: 'falta' }, { origen: 'y.md', estado: 'permiso' }]);
  });
});

describe('construirSelector: lo actual', () => {
  it('marca el proyecto abierto por archivo y nombre', () => {
    const a = construirSelector(base({ abierto: { archivo: 'p456.md', proyecto: 'Proyecto 456' } }));
    expect(a.actual).toBe(claveProyecto('b', 'f')); expect(a.portafolios[1]!.proyectos[0]!.actual).toBe(true); expect(a.portafolios[0]!.proyectos.some(p => p.actual)).toBe(false);
  });
  it('con el Resumen abierto se marca el portafolio y ningún proyecto', () => {
    const a = construirSelector(base({ enPortafolio: 'a', abierto: { archivo: 'p456.md', proyecto: 'Proyecto 456' } }));
    expect(a.actual).toBe('p:a'); expect(a.portafolios[0]!.actual).toBe(true); expect(a.portafolios.some(p => p.proyectos.some(y => y.actual))).toBe(false);
  });
  it('el mismo archivo en dos portafolios: manda el de origen', () => {
    const dup: PortafolioSel = { ...B, proyectos: [py('c/p123', 'Proyecto 123')] };
    const a = construirSelector(base({ portafolios: [A, dup], abierto: { archivo: 'p123.md', proyecto: 'Proyecto 123' }, origen: { portafolio: 'b', nombre: 'Portafolio B', ref: 'c/p123', archivo: 'p123.md' } }));
    expect(a.actual).toBe(claveProyecto('b', 'c/p123'));
    expect(construirSelector(base({ portafolios: [A, dup], abierto: { archivo: 'p123.md', proyecto: 'Proyecto 123' } })).actual).toBe(claveProyecto('a', 'c/p123'));
  });
  it('un archivo abierto fuera de portafolios se marca entre los recientes, o se agrega si no está', () => {
    const r = construirSelector(base({ abierto: { archivo: 'suelto.md', proyecto: '' }, recientes: [{ indice: 0, nombre: 'suelto.md', proyecto: '', actual: true }] }));
    expect(r.recientes.map(x => [x.titulo, x.actual])).toEqual([['suelto', true]]); expect(r.actual).toBe('r:0');
    const s = construirSelector(base({ portafolios: [], abierto: { archivo: 'solo.md', proyecto: 'Solo' } }));
    expect(s.recientes).toMatchObject([{ indice: -1, titulo: 'Solo', actual: true }]);
  });
});

describe('migas', () => {
  const origen = { portafolio: 'a', nombre: 'Portafolio A', ref: 'c/p123', archivo: 'p123.md' };
  const abierto = { archivo: 'p123.md', proyecto: 'Proyecto 123' };
  it('aparecen con el proyecto abierto desde ese portafolio', () => {
    expect(construirSelector(base({ abierto, origen })).migas).toEqual({ portafolio: 'a', nombre: 'Portafolio A', proyecto: 'Proyecto 123' });
  });
  it('no aparecen en el Resumen, con otro archivo abierto ni si el portafolio o el proyecto ya no existen', () => {
    expect(construirSelector(base({ abierto, origen, enPortafolio: 'a' })).migas).toBeNull();
    expect(migasDe(origen, { archivo: 'otro.md', proyecto: '' }, [A, B])).toBeNull();
    expect(migasDe(origen, abierto, [B])).toBeNull();
    expect(migasDe(origen, abierto, [{ ...A, proyectos: [py('c/p321', 'Proyecto 321')] }, B])).toBeNull();
    expect(migasDe(null, abierto, [A])).toBeNull();
  });
  it('si el portafolio aún no se lee, o sus orígenes están sin permiso, se confía en lo guardado', () => {
    expect(migasDe(origen, abierto, null)).toMatchObject({ nombre: 'Portafolio A' });
    expect(construirSelector(base({ abierto, origen, portafolios: [], listo: false })).migas).toMatchObject({ portafolio: 'a' });
    expect(migasDe(origen, abierto, [{ ...A, sinLeer: true, proyectos: [] }])).not.toBeNull();
    expect(migasDe(origen, abierto, [{ ...A, proyectos: [], origenes: [{ id: 'c', nombre: 'Carpeta', tipo: 'carpeta', estado: 'permiso' }] }])).not.toBeNull();
  });
  it('usa el nombre vivo del portafolio (por si se renombró)', () => {
    expect(migasDe(origen, abierto, [{ ...A, nombre: 'Nuevo' }])!.nombre).toBe('Nuevo');
  });
});

describe('candadoDe', () => {
  const ahora = Date.parse('2026-11-06T12:00:00Z'), c = (u: string, ms: number) => ({ usuario: u, desde: new Date(ahora - ms).toISOString(), latido: new Date(ahora - ms).toISOString() });
  it('libre, mío, de otra persona y vencido', () => {
    expect(candadoDe(null, 'Ana', ahora)).toEqual(libre);
    expect(candadoDe(c('Ana', 1000), 'Ana', ahora)).toEqual({ estado: 'mio', persona: 'Ana' });
    expect(candadoDe(c('Luis', 1000), 'Ana', ahora)).toEqual({ estado: 'otro', persona: 'Luis' });
    expect(candadoDe(c('Luis', 6 * 60e3), 'Ana', ahora)).toEqual(libre);
  });
});

describe('teclado del árbol', () => {
  const a = construirSelector(base({ recientes: [{ indice: 0, nombre: 's.md', proyecto: '', actual: false }] }));
  const vacio = new Set<string>();
  it('filas visibles: portafolios con sus proyectos y el grupo de recientes; lo plegado oculta hijos', () => {
    expect(filasVisibles(a, vacio).map(f => f.clave)).toEqual(['p:a', claveProyecto('a', 'c/p123'), claveProyecto('a', 'c/p321'), 'p:b', claveProyecto('b', 'f'), 'g:recientes', 'r:0']);
    expect(filasVisibles(a, new Set(['p:a'])).map(f => f.clave)).toEqual(['p:a', 'p:b', claveProyecto('b', 'f'), 'g:recientes', 'r:0']);
  });
  it('flechas arriba y abajo mueven el foco sin salirse; Inicio y Fin', () => {
    const f = filasVisibles(a, vacio);
    expect(teclaArbol(f, 'p:a', 'ArrowDown', vacio)).toEqual({ foco: claveProyecto('a', 'c/p123') });
    expect(teclaArbol(f, 'p:a', 'ArrowUp', vacio)).toEqual({ foco: 'p:a' });
    expect(teclaArbol(f, 'r:0', 'ArrowDown', vacio)).toEqual({ foco: 'r:0' });
    expect(teclaArbol(f, 'p:b', 'End', vacio)).toEqual({ foco: 'r:0' }); expect(teclaArbol(f, 'p:b', 'Home', vacio)).toEqual({ foco: 'p:a' });
  });
  it('izquierda pliega, o sube al padre; derecha despliega, o entra al primer hijo', () => {
    const f = filasVisibles(a, vacio);
    expect(teclaArbol(f, 'p:a', 'ArrowLeft', vacio)).toEqual({ plegar: { clave: 'p:a', plegado: true } });
    expect(teclaArbol(f, claveProyecto('a', 'c/p321'), 'ArrowLeft', vacio)).toEqual({ foco: 'p:a' });
    expect(teclaArbol(f, 'p:a', 'ArrowRight', vacio)).toEqual({ foco: claveProyecto('a', 'c/p123') });
    const p = new Set(['p:a']);
    expect(teclaArbol(filasVisibles(a, p), 'p:a', 'ArrowRight', p)).toEqual({ plegar: { clave: 'p:a', plegado: false } });
    expect(teclaArbol(f, claveProyecto('a', 'c/p123'), 'ArrowRight', vacio)).toBeNull();
  });
  it('Enter y espacio eligen; Escape cierra; otras teclas no hacen nada', () => {
    const f = filasVisibles(a, vacio);
    expect(teclaArbol(f, 'p:b', 'Enter', vacio)).toEqual({ elegir: 'p:b' }); expect(teclaArbol(f, 'p:b', ' ', vacio)).toEqual({ elegir: 'p:b' });
    expect(teclaArbol(f, 'p:b', 'Escape', vacio)).toEqual({ cerrar: true }); expect(teclaArbol(f, 'p:b', 'x', vacio)).toBeNull();
  });
});
