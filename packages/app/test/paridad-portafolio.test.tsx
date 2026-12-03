import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { alertasResumen, candadoNuevo, datosAvance, documentoNuevo, parseMD, toMD, type Actividad, type Documento } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';
import { EditorPortafolio } from '../src/estado/editorPortafolio';
import { PanelAlertas } from '../src/componentes/portafolio/PanelAlertas';
import { PanelAvance } from '../src/componentes/portafolio/PanelAvance';
import { TableroProyectos } from '../src/componentes/portafolio/TableroProyectos';
import { BarraPresentacion } from '../src/componentes/BarraPresentacion';
import { Carga } from '../src/vistas/Carga';
import { ProveedorProyectos } from '../src/estado/proyectos';

const HOY = '2026-12-07';
const act = (p: Partial<Actividad>): Actividad => ({ id: 1, negocio: '', actividad: 'x', tamano: 'XL', prioridad: '', etiquetas: [], depende: [], repite: '', responsable: 'Marta', inicio: '2026-12-07', fin: '2026-12-11', estado: 'Planeado', terminada: '', ...p });
const doc = (nombre: string, acts: Actividad[]): Documento => ({ ...documentoNuevo({ proyecto: nombre, inicio: '2026-10-01', fin: '2026-12-31' }), actividades: acts });
const colores = new Map([['Alfa', 0], ['Beta', 1]]);
const nada = () => {};

describe('Carga del Portafolio: personas sobreasignadas entre proyectos', () => {
  const fusion = doc('Portafolio', [act({ id: 1, negocio: 'Alfa › A', tamano: 'L' }), act({ id: 2, negocio: 'Beta › B', tamano: 'XL' })]);
  const pintar = (c: Map<string, number> | null) => renderToStaticMarkup(<ProveedorProyectos value={c}><Carga doc={fusion} lista={fusion.actividades} hoy={HOY} onIr={nada} msgVacio="" /></ProveedorProyectos>);
  it('marca la fila y la semana, y desglosa por proyecto con sus colores', () => {
    const h = pintar(colores);
    expect(h).toContain('pf-cg-multi'); expect(h).toContain('pf-multi'); expect(h).toContain('Sobreasignada entre proyectos');
    expect(h).toContain('semana del '); expect(h).toContain('56 h de 40 h'); expect(h).toContain('1 act. · 40 h'); expect(h).toContain('1 act. · 16 h');
    expect(h).toMatch(/pf-etq pfc0[^>]*><i class="pf-pt"><\/i>Alfa/);
  });
  it('en la vista normal (sin proyectos) no aparece nada de esto', () => {
    const h = pintar(null);
    expect(h).not.toContain('pf-cg-multi'); expect(h).not.toContain('Sobreasignada'); expect(h).not.toContain('pf-multi');
  });
});

describe('Alertas del Resumen (render)', () => {
  const alertas = alertasResumen({ proyectos: [], actividades: [act({ id: 1, negocio: 'Alfa › A' }), act({ id: 2, negocio: 'Beta › B' })], hoy: HOY });
  it('sin alertas no se pinta nada (sin ruido)', () => {
    expect(renderToStaticMarkup(<PanelAlertas alertas={[]} abierto onAbierto={nada} onIr={nada} />)).toBe('');
  });
  it('es una franja plegable accesible; cada alerta es un botón con su desglose de colores', () => {
    const h = renderToStaticMarkup(<ProveedorProyectos value={colores}><PanelAlertas alertas={alertas} abierto onAbierto={nada} onIr={nada} /></ProveedorProyectos>);
    expect(h).toContain('aria-label="Alertas del portafolio"'); expect(h).toContain('<details open');
    expect(h).toMatch(/<button type="button" class="pf-alerta alta"[^>]*title="Abre la vista Carga con esa persona"/);
    expect(h).toContain('Marta'); expect(h).toContain('pfc0'); expect(h).toContain('pfc1');
    expect(renderToStaticMarkup(<PanelAlertas alertas={alertas} abierto={false} onAbierto={nada} onIr={nada} />)).not.toContain('<details open');
  });
  it('el Resumen pinta las alertas y la gráfica de avance (plegable) sólo si se las pasan', () => {
    const base = { proyectos: [], origenes: [], hoy: HOY, orden: 'nombre' as const, onOrden: nada, onAbrir: nada, onQuitar: nada, onReconfirmar: nada };
    const sin = renderToStaticMarkup(<ProveedorProyectos value={colores}><TableroProyectos {...base} /></ProveedorProyectos>);
    const con = renderToStaticMarkup(<ProveedorProyectos value={colores}><TableroProyectos {...base} alertas={alertas} onAlerta={nada} avance={<PanelAvance combinado={null} proyectos={[]} unidad="act" onUnidad={nada} abierto={false} onAbierto={nada} />} /></ProveedorProyectos>);
    expect(sin).not.toContain('pf-alertas'); expect(sin).not.toContain('pf-avance');
    expect(con).toContain('pf-alertas'); expect(con).toContain('Gráfica de avance');
  });
});

describe('Gráfica de avance del Portafolio', () => {
  it('abierta muestra la combinada y una por proyecto con su color', () => {
    const d = doc('Alfa', [act({ id: 1, estado: 'Terminado', terminada: '2026-11-10', fin: '2026-11-10' }), act({ id: 2 })]);
    const av = datosAvance(d, 'act', HOY);
    const h = renderToStaticMarkup(<ProveedorProyectos value={colores}><PanelAvance combinado={av} proyectos={[{ ref: 'a', nombre: 'Alfa', d: av }, { ref: 'b', nombre: 'Beta', d: null }]} unidad="act" onUnidad={nada} abierto onAbierto={nada} /></ProveedorProyectos>);
    expect(h).toContain('Todos los proyectos'); expect(h).toContain('av-svg'); expect(h).toContain('data-ref="a"'); expect(h).toContain('pfc0');
    expect(h).toContain('Define la meta (inicio y fin)');   // Beta no tiene meta
  });
});

describe('Modo Presentar del Portafolio (barra)', () => {
  const props = { proyecto: 'Mi portafolio', fecha: 'lunes', pct: 25, vencidas: 3, vista: 'lista' as const, onVista: nada, negocio: 'Todos los proyectos', onNegocio: nada, onZoom: nada, onSalir: nada };
  it('el Resumen es una pantalla más; con él activo, pasar de proyecto se deshabilita con su pista', () => {
    const h = renderToStaticMarkup(<BarraPresentacion {...props} resumen={{ activo: true, onResumen: nada }} etiquetaNeg={{ anterior: 'Proyecto anterior (←)', siguiente: 'Proyecto siguiente (→)', pista: 'Sólo en vistas combinadas' }} />);
    expect(h).toContain('>Resumen</button>'); expect(h).toContain('class="on">Resumen'); expect(h).toContain('disabled=""'); expect(h).toContain('Sólo en vistas combinadas'); expect(h).toContain('aria-label="Proyecto anterior (←)"');
    expect(h).not.toMatch(/class="on">Lista/);
  });
  it('en una vista combinada se puede pasar de proyecto; la barra normal no cambia', () => {
    const comb = renderToStaticMarkup(<BarraPresentacion {...props} resumen={{ activo: false, onResumen: nada }} etiquetaNeg={{ anterior: 'a', siguiente: 'b', pista: 'p' }} />);
    expect(comb).not.toContain('disabled'); expect(comb).toMatch(/class="on">Lista/);
    const normal = renderToStaticMarkup(<BarraPresentacion {...props} />);
    expect(normal).not.toContain('Resumen'); expect(normal).not.toContain('disabled'); expect(normal).toContain('aria-label="Negocio anterior"');
  });
});

/* ---- respaldos por proyecto ---- */
const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8');
const md = (n: string) => demo.replaceAll('Lanzamiento Portal de Clientes', n);
const orig = (id: string): Origen => ({ id, tipo: 'archivo', nombre: id + '.md' });
function falso(disco: Record<string, string>) {
  let reloj = 1;
  const alm = {
    disco, disponible: () => true, listar: async () => [{ id: 'p', nombre: 'P', origenes: Object.keys(disco).map(orig) } as Portafolio], guardar: async () => {},
    agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async (id: string) => ({ estado: 'ok' as const, proyectos: disco[id] === undefined ? [] : [{ ref: id, origen: id, nombre: id + '.md', texto: disco[id]!, modificado: reloj } as ProyectoLeido] }),
    modificados: async () => ({}), pedirPermiso: async () => true,
    releer: async (ref: string) => (disco[ref] === undefined ? null : { ref, origen: ref, nombre: ref + '.md', texto: disco[ref]!, modificado: reloj }),
    escribir: async (ref: string, t: string) => { disco[ref] = t; reloj++; }, permisoEscritura: async () => true,
  } as unknown as AlmacenPortafolios & { disco: Record<string, string> };
  return alm;
}
async function armar() {
  const alm = falso({ a: md('Alfa'), b: md('Beta') }), store = new StorePortafolios(alm); await store.iniciar();
  const avisos: string[] = [];
  const editor = new EditorPortafolio({ almacen: alm, store, usuario: () => 'Ana', latidoMs: 60e3, ui: { confirmar: async () => true, avisar: m => { avisos.push(m); }, pedirUsuario: async () => 'Ana' } });
  return { alm, store, editor, avisos };
}

describe('Respaldos de un proyecto desde el Portafolio', () => {
  it('lista los respaldos del proyecto con la misma base por archivo y restaura tomándolo', async () => {
    const { alm, editor } = await armar();
    const s = (await editor.sesionPara('a'))!;
    await s.respaldar('Prueba');
    expect((await s.leerRespaldos()).map(r => r.motivo)).toContain('Al abrir el archivo');   // abrir el proyecto ya deja un respaldo, como en la vista normal
    // un cambio posterior en el proyecto (el nombre de la meta)
    await editor.editarEn('a', d => ({ ...d, meta: { ...d.meta, proyecto: 'Cambiado' } }));
    await editor.esperar();
    expect(parseMD(alm.disco.a!).meta.proyecto).toBe('Cambiado');
    const r = (await s.leerRespaldos()).find(x => x.motivo === 'Al abrir el archivo')!;
    expect(await editor.restaurarRespaldo('a', r)).toBe(true);
    await editor.esperar();
    expect(parseMD(alm.disco.a!).meta.proyecto).toBe('Alfa');
    expect(parseMD(alm.disco.b!).meta.proyecto).toBe('Beta');   // el otro proyecto no se toca
    expect((await s.leerRespaldos()).some(x => x.motivo === 'Antes de restaurar')).toBe(true);
  });
  it('si lo edita otra persona no cambia nada y avisa', async () => {
    const { alm, editor, avisos } = await armar();
    const s = (await editor.sesionPara('a'))!; await s.respaldar('Prueba');
    const r = (await s.leerRespaldos())[0]!;
    alm.disco.a = toMD({ ...parseMD(alm.disco.a!), meta: { ...parseMD(alm.disco.a!).meta, proyecto: 'Cambiado' }, candado: candadoNuevo(null, 'Luis') });
    await s.refrescar();
    const antes = alm.disco.a;
    expect(await editor.restaurarRespaldo('a', r)).toBe(false);
    expect(alm.disco.a).toBe(antes);
    expect(avisos.length).toBeGreaterThan(0);
  });
});
