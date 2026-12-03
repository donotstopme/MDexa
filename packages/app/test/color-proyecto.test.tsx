import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PALETA_PROYECTOS, coloresDeFusion, elegidosPorNombre } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';
import { ColorProyecto } from '../src/componentes/portafolio/ColorProyecto';
import { TableroProyectos } from '../src/componentes/portafolio/TableroProyectos';
import { ProveedorProyectos } from '../src/estado/proyectos';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const md = (n: string) => demo.replaceAll('Lanzamiento Portal de Clientes', n);
const orig = (id: string, tipo: 'archivo' | 'carpeta' = 'archivo'): Origen => ({ id, tipo, nombre: id });

function almacen(guardados: Portafolio[]) {
  const discos: Record<string, string> = { a: md('Alfa'), 'c/b.md': md('Beta'), 'c/d.md': md('Delta') };
  const alm = {
    guardados, disponible: () => true, listar: async () => alm.guardados, guardar: async (ps: Portafolio[]) => { alm.guardados = JSON.parse(JSON.stringify(ps)); },
    agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async (id: string) => ({ estado: 'ok' as const, proyectos: Object.keys(discos).filter(r => r === id || r.startsWith(id + '/')).map(r => ({ ref: r, origen: id, nombre: r.split('/').pop()!, texto: discos[r]!, modificado: 1 })) }),
    modificados: async () => ({}), pedirPermiso: async () => true, releer: async () => null, escribir: async () => {}, permisoEscritura: async () => true,
  } as unknown as AlmacenPortafolios & { guardados: Portafolio[] };
  return alm;
}
const base = (): Portafolio[] => [{ id: 'p1', nombre: 'Mío', origenes: [orig('a'), orig('c', 'carpeta')] }];

describe('color elegido: se guarda con la lista de portafolios de este equipo (nunca en el .md)', () => {
  it('colorear guarda por ref, vuelve al automático con null y se conserva al recargar', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm);
    await s.iniciar();
    const auto = coloresDeFusion(s.getSnapshot().fusion).get('Beta')!, otro = (auto + 4) % 10;
    await s.colorear('c/b.md', otro);
    expect(alm.guardados[0]!.colores).toEqual({ 'c/b.md': otro });
    expect(coloresDeFusion(s.getSnapshot().fusion, s.getSnapshot().portafolios[0]!.colores).get('Beta')).toBe(otro);
    const s2 = new StorePortafolios(alm); await s2.iniciar();                      // «recargar»
    expect(s2.getSnapshot().portafolios[0]!.colores).toEqual({ 'c/b.md': otro });
    await s.colorear('c/b.md', null);
    expect(alm.guardados[0]!.colores).toBeUndefined(); expect('colores' in alm.guardados[0]!).toBe(false);
  });
  it('no acepta índices fuera de la paleta', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar();
    await s.colorear('a', 10); await s.colorear('a', -1); await s.colorear('a', 2.5);
    expect(alm.guardados[0]!.colores).toBeUndefined();
  });
  it('quitar el origen limpia la elección de sus proyectos y deja las de los demás', async () => {
    const alm = almacen(base()), s = new StorePortafolios(alm); await s.iniciar();
    await s.colorear('a', 1); await s.colorear('c/b.md', 2); await s.colorear('c/d.md', 3);
    await s.quitarOrigen('c');
    expect(alm.guardados[0]!.colores).toEqual({ a: 1 });
    await s.quitarOrigen('a');
    expect(alm.guardados[0]!.colores).toBeUndefined();
  });
  it('cada portafolio tiene sus colores; eliminar el portafolio se lleva los suyos', async () => {
    const alm = almacen([...base(), { id: 'p2', nombre: 'Otro', origenes: [orig('a')] }]), s = new StorePortafolios(alm); await s.iniciar();
    await s.colorear('a', 5);
    await s.elegir('p2'); await s.colorear('a', 7);
    expect(alm.guardados.map(p => p.colores)).toEqual([{ a: 5 }, { a: 7 }]);
    await s.eliminar('p2'); expect(alm.guardados.map(p => p.id)).toEqual(['p1']); expect(alm.guardados[0]!.colores).toEqual({ a: 5 });
  });
});

describe('selector de color: accesible, con la paleta fija y «Automático»', () => {
  const Paleta = (p: { elegido?: number }) => <ColorProyecto proyecto="Alfa" actual={p.elegido ?? 0} elegido={p.elegido} onElegir={() => {}} />;
  it('el botón dice el proyecto y el color (y si es automático) y anuncia que abre un diálogo', () => {
    const h = renderToStaticMarkup(<Paleta />);
    expect(h).toContain('aria-haspopup="dialog"'); expect(h).toContain('aria-expanded="false"'); expect(h).toContain('aria-label="Color de Alfa: azul (automático)"');
    expect(renderToStaticMarkup(<Paleta elegido={3} />)).toContain('aria-label="Color de Alfa: turquesa"');
  });
  it('la tarjeta del Resumen ofrece el selector sólo en el Portafolio, con el color efectivo (elegido o automático)', async () => {
    const st = new StorePortafolios(almacen(base())); await st.iniciar();
    const e = st.getSnapshot(), colores = coloresDeFusion(e.fusion, { 'c/b.md': 6 });
    const props = { proyectos: e.proyectos, origenes: e.origenes, hoy: '2026-11-06', orden: 'nombre' as const, onOrden() {}, onAbrir() {}, onQuitar() {}, onReconfirmar() {}, colorElegido: (r: string) => (r === 'c/b.md' ? 6 : undefined), onColor() {} };
    const dentro = renderToStaticMarkup(<ProveedorProyectos value={colores}><TableroProyectos {...props} /></ProveedorProyectos>).replaceAll('<!-- -->', '');
    expect((dentro.match(/pf-colorbtn/g) || []).length).toBe(3);
    expect(dentro).toContain('aria-label="Color de Beta: café"');                   // elegido: sin «(automático)»
    expect(dentro).toMatch(/aria-label="Color de Alfa: [a-zé]+ \(automático\)"/);
    expect(renderToStaticMarkup(<TableroProyectos {...props} />)).not.toContain('pf-colorbtn');   // fuera del Portafolio no hay selector
  });
});
