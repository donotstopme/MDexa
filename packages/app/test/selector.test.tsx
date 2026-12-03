import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { construirSelector, parseMD, type EntradaSelector } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';
import { entradaSelector } from '../src/estado/selector';
import type { EditorPortafolio } from '../src/estado/editorPortafolio';
import { SelectorProyecto } from '../src/componentes/SelectorProyecto';
import { Cabecera } from '../src/componentes/Cabecera';
import { ATAJOS } from '../src/componentes/DialogoAtajos';
import { cambiarIdioma } from '../src/estado/idioma';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const md = (nombre: string, extra = '') => demo.replaceAll('Lanzamiento Portal de Clientes', nombre).replace('- Meta fin: 2026-12-18\n', '- Meta fin: 2026-12-18\n' + extra);
const sin = (h: string) => h.replaceAll('<!-- -->', '');
const orig = (id: string, tipo: 'archivo' | 'carpeta' = 'archivo'): Origen => ({ id, tipo, nombre: id });

/** A = carpeta con dos proyectos (uno lo edita Luis); B = un archivo; C = una carpeta sin permiso */
function falso(): AlmacenPortafolios & { leidos: string[] } {
  const ahora = new Date().toISOString();
  const disco: Record<string, string> = { 'c/p321.md': md('Proyecto 321', `- En edición: Luis | ${ahora} | ${ahora}\n`), 'c/p123.md': md('Proyecto 123'), 'f': md('Proyecto 456') };
  const origenes: Record<string, string[]> = { c: ['c/p321.md', 'c/p123.md'], f: ['f'] };
  const leidos: string[] = [];
  const guardados: Portafolio[] = [
    { id: 'a', nombre: 'Portafolio A', origenes: [orig('c', 'carpeta')] }, { id: 'b', nombre: 'Portafolio B', origenes: [orig('f')] }, { id: 'x', nombre: 'Portafolio X', origenes: [orig('r', 'carpeta')] }];
  return {
    leidos, disponible: () => true, listar: async () => guardados, guardar: async () => {}, agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async id => {
      leidos.push(id);
      if (id === 'r') return { estado: 'permiso', proyectos: [] };
      const proyectos: ProyectoLeido[] = (origenes[id] ?? []).map(r => ({ ref: r, origen: id, nombre: r.split('/').pop()!, texto: disco[r]!, modificado: 1 }));
      return { estado: 'ok', proyectos };
    },
    modificados: async () => ({}), pedirPermiso: async () => true, releer: async () => null, escribir: async () => {}, permisoEscritura: async () => true,
  };
}
const editorFalso = { docDe: () => null } as unknown as EditorPortafolio;

describe('StorePortafolios para el selector', () => {
  it('cargarTodos lee los orígenes de los demás portafolios una sola vez y vistaDe los muestra', async () => {
    const alm = falso(), s = new StorePortafolios(alm);
    await s.iniciar();
    expect(alm.leidos).toEqual(['c']);   // sólo el activo
    const ps = s.getSnapshot().portafolios;
    expect(s.vistaDe(ps[1]).sinLeer).toBe(true); expect(s.vistaDe(ps[1]).proyectos).toEqual([]);
    const antes = s.getSnapshot();
    await s.cargarTodos();
    expect(alm.leidos.sort()).toEqual(['c', 'f', 'r']);
    expect(s.getSnapshot()).not.toBe(antes);   // nuevo snapshot para quien mira
    expect(s.vistaDe(ps[1]).proyectos.map(p => p.nombre)).toEqual(['Proyecto 456']);
    expect(s.vistaDe(ps[2]).origenes[0]!.estado).toBe('permiso');
    await s.cargarTodos(); expect(alm.leidos.length).toBe(3);   // nada nuevo que leer
  });
  it('el portafolio activo sigue igual que antes (proyectos sin repetidos y fusión)', async () => {
    const s = new StorePortafolios(falso()); await s.iniciar();
    expect(s.getSnapshot().proyectos.map(p => p.nombre)).toEqual(['Proyecto 321', 'Proyecto 123']);
  });
});

describe('entradaSelector + construirSelector con el store real', () => {
  it('árbol con carpeta, archivo, candado ajeno y origen sin permiso', async () => {
    const s = new StorePortafolios(falso()); await s.iniciar(); await s.cargarTodos();
    const e = entradaSelector({ pf: s.getSnapshot(), store: s, editor: editorFalso, usuario: 'Ana', ahora: Date.now(), recientes: [{ indice: 0, nombre: 'suelto.md', proyecto: 'Suelto', actual: false }], abierto: null, docAbierto: null, enPortafolio: false, origen: null });
    const a = construirSelector(e);
    expect(a.portafolios.map(p => [p.nombre, p.cuenta])).toEqual([['Portafolio A', 2], ['Portafolio B', 1], ['Portafolio X', 0]]);
    expect(a.portafolios[0]!.proyectos.map(p => [p.nombre, p.candado.estado, p.candado.persona])).toEqual([['Proyecto 123', 'libre', ''], ['Proyecto 321', 'otro', 'Luis']]);
    expect(a.portafolios[2]!.avisos).toEqual([{ origen: 'r', estado: 'permiso' }]);
    expect(a.recientes.map(r => r.titulo)).toEqual(['Suelto']);
  });
  it('el proyecto abierto usa el candado más fresco de la sesión', async () => {
    const s = new StorePortafolios(falso()); await s.iniciar();
    const doc = { ...parseMD(md('Proyecto 123')), candado: { usuario: 'Ana', desde: new Date().toISOString(), latido: new Date().toISOString() } };
    const e = entradaSelector({ pf: s.getSnapshot(), store: s, editor: editorFalso, usuario: 'Ana', ahora: Date.now(), recientes: [], abierto: { archivo: 'p123.md', proyecto: 'Proyecto 123' }, docAbierto: doc, enPortafolio: false, origen: null });
    const a = construirSelector(e), y = a.portafolios[0]!.proyectos.find(p => p.actual)!;
    expect(y.nombre).toBe('Proyecto 123'); expect(y.candado.estado).toBe('mio');
  });
});

const arbolDemo = (extra: Partial<EntradaSelector> = {}) => construirSelector({
  portafolios: [
    { id: 'a', nombre: 'Portafolio A', origenes: [{ id: 'c', nombre: 'c', tipo: 'carpeta', estado: 'ok' }], proyectos: [
      { ref: 'c/p123', nombre: 'Proyecto 123', archivo: 'p123.md', error: false, candado: { estado: 'libre', persona: '' } },
      { ref: 'c/p321', nombre: 'Proyecto 321', archivo: 'p321.md', error: false, candado: { estado: 'otro', persona: 'Luis' } }] },
    { id: 'b', nombre: 'Portafolio B', origenes: [{ id: 'r', nombre: 'Red', tipo: 'carpeta', estado: 'permiso' }], proyectos: [
      { ref: 'f', nombre: 'Proyecto 456', archivo: 'p456.md', error: false, candado: { estado: 'mio', persona: 'Ana' } },
      { ref: 'g', nombre: 'Roto', archivo: 'roto.md', error: true, candado: { estado: 'libre', persona: '' } }] }],
  recientes: [{ indice: 0, nombre: 'suelto.md', proyecto: 'Suelto', actual: false }], abierto: { archivo: 'p123.md', proyecto: 'Proyecto 123' }, enPortafolio: '', origen: null, ...extra });
const nada = () => {};
const pintar = (arbol = arbolDemo(), disponible = true, cargando = false) => sin(renderToStaticMarkup(
  <SelectorProyecto arbol={arbol} ancla={{} as HTMLElement} cargando={cargando} disponible={disponible} onCerrar={nada} onPortafolio={nada} onProyecto={nada} onReciente={nada} onNuevo={nada} onAbrir={nada} />));

describe('SelectorProyecto (render)', () => {
  it('es un árbol accesible: tree, treeitem con nivel, expandido y seleccionado', () => {
    const h = pintar();
    expect(h).toContain('role="dialog"'); expect(h).toContain('role="tree"'); expect(h).toContain('aria-label="Portafolios y proyectos"');
    expect((h.match(/role="treeitem"/g) || []).length).toBe(2 + 4 + 1 + 1);   // 2 portafolios, 4 proyectos, grupo Recientes y 1 reciente
    expect((h.match(/aria-level="1"/g) || []).length).toBe(3); expect((h.match(/aria-level="2"/g) || []).length).toBe(5);
    expect((h.match(/aria-expanded="true"/g) || []).length).toBe(3);
    expect((h.match(/aria-selected="true"/g) || []).length).toBe(1);   // sólo el proyecto abierto
    expect(h).toMatch(/aria-selected="true"[^>]*>.*?Proyecto 123/s);
  });
  it('muestra portafolios con su cuenta, proyectos, candados, recientes y las acciones del pie', () => {
    const h = pintar();
    for (const s of ['Portafolio A', 'Portafolio B', 'Proyecto 123', 'Proyecto 321', 'Proyecto 456', 'Recientes', 'Suelto', 'lo edita Luis', 'lo tienes tú', 'libre', 'abierto', 'Nuevo portafolio…', 'Abrir .md…']) expect(h).toContain(s);
    expect(h).toMatch(/class="sel-cuenta"[^>]*>2</);
  });
  it('avisa un origen sin permiso y un proyecto no válido (deshabilitado)', () => {
    const h = pintar();
    expect(h).toContain('Permiso pendiente'); expect(h).toContain('Permiso pendiente: Red. Abre el portafolio para reconfirmarlo.');
    expect(h).toContain('no válido'); expect(h).toContain('aria-disabled="true"');
  });
  it('sólo una fila tiene tabIndex 0 (la que está abierta)', () => {
    const h = pintar();
    expect((h.match(/tabindex="0"/g) || []).length).toBe(1); expect(h).toMatch(/tabindex="0"[^>]*>.*?Proyecto 123/s);
  });
  it('con el Resumen abierto se marca el portafolio', () => {
    const h = pintar(arbolDemo({ enPortafolio: 'b' }));
    expect(h).toMatch(/aria-selected="true"[^>]*>.*?Portafolio B/s); expect((h.match(/aria-selected="true"/g) || []).length).toBe(1);
  });
  it('sin portafolios: recientes y acciones, sin árbol vacío ni rastro de portafolios', () => {
    const h = pintar(construirSelector({ portafolios: [], recientes: [{ indice: 0, nombre: 'a.md', proyecto: 'Alfa', actual: false }], abierto: null, enPortafolio: '', origen: null }));
    expect(h).toContain('Alfa'); expect(h).toContain('Recientes'); expect(h).not.toContain('Portafolio A'); expect(h).toContain('Nuevo portafolio…');
  });
  it('sin nada que mostrar, explica qué aparecerá', () => {
    const h = pintar(construirSelector({ portafolios: [], recientes: [], abierto: null, enPortafolio: '', origen: null }));
    expect(h).not.toContain('role="tree"'); expect(h).toContain('Aquí aparecerán tus portafolios y los archivos que abras.');
  });
  it('sin File System Access: el archivo abierto y los recientes, «Nuevo portafolio» deshabilitado con su nota', () => {
    const h = pintar(construirSelector({ portafolios: [], recientes: [], abierto: { archivo: 'copia.md', proyecto: 'Copia' }, enPortafolio: '', origen: null }), false);
    expect(h).toContain('Copia'); expect(h).toContain('abierto'); expect(h).toMatch(/<button[^>]*disabled[^>]*>.*?Nuevo portafolio…/s); expect(h).toContain('Los portafolios necesitan Chrome o Edge');
    expect(h).toMatch(/<button type="button">.*?Abrir \.md…/s);
  });
  it('mientras lee lo dice', () => { expect(pintar(arbolDemo(), true, true)).toContain('Leyendo…'); });
  it('en inglés', () => {
    cambiarIdioma('en');
    try { const h = pintar(); for (const s of ['Recent', 'Portfolios and projects', 'New portfolio…', 'Open .md…', 'Luis is editing it', 'you have it', 'free', 'Permission needed']) expect(h).toContain(s); }
    finally { cambiarIdioma('es'); }
  });
});

describe('Cabecera con selector', () => {
  const props = { titulo: 'Proyecto 123', archivo: 'p123.md', usuario: 'Ana', hayArchivo: true, novedades: 0, menciones: 0, tema: 'auto' as const, onAbrir: nada, onRefrescar: nada, onNovedades: nada, onBitacora: nada, onReporte: nada, onManual: nada, onTema: nada, onUsuario: nada, extras: [] };
  const cab = (selector?: Parameters<typeof Cabecera>[0]['selector']) => sin(renderToStaticMarkup(<Cabecera {...props} selector={selector} />));
  it('sin selector el título es el de siempre', () => {
    const h = cab(); expect(h).toContain('<h1 title="Proyecto 123">Proyecto 123</h1>'); expect(h).not.toContain('sel-btn');
  });
  it('con selector el nombre es un botón con chevrón que abre un árbol', () => {
    const h = cab({ abierto: false, onAbrir: nada });
    expect(h).toContain('class="sel-btn"'); expect(h).toContain('aria-haspopup="tree"'); expect(h).toContain('aria-expanded="false"'); expect(h).toContain('▾'); expect(h).not.toContain('sel-miga');
    expect(h).toContain('Cambiar de proyecto o portafolio (Ctrl+K)');
    expect(cab({ abierto: true, onAbrir: nada })).toContain('aria-expanded="true"');
  });
  it('con migas muestra «Portafolio › Proyecto» y el portafolio es un botón', () => {
    const h = cab({ abierto: false, onAbrir: nada, migas: { nombre: 'Portafolio A', onClick: nada } });
    expect(h).toMatch(/class="sel-miga"[^>]*><span class="sel-txt">Portafolio A<\/span><\/button><span class="sel-sep" aria-hidden="true">›<\/span><button/);
    expect(h).toContain('Volver al Resumen de «Portafolio A»');
  });
});

describe('atajo del selector', () => {
  it('Ctrl+K está en la lista de atajos', () => {
    expect(ATAJOS.flatMap(([, l]) => l).some(([k, d]) => k.join('+') === 'Ctrl+K' && d.includes('proyecto o portafolio'))).toBe(true);
  });
});
