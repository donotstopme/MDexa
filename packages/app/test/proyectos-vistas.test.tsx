import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { armarBloques, bloquesProyectos, coloresDeFusion, filtrar, filtrosVacios, fusionar, hoy as _h, parseMD, statsNegocios, type Agrupar, type Documento } from '@mdexa/core';
import { Calendario } from '../src/vistas/Calendario';
import { Carga } from '../src/vistas/Carga';
import { Gantt } from '../src/vistas/Gantt';
import { IconoBloque, Lista } from '../src/vistas/Lista';
import { Mias } from '../src/vistas/Mias';
import { Tablero } from '../src/vistas/Tablero';
import { PanelNegocios } from '../src/componentes/PanelNegocios';
import { ReporteContenido } from '../src/componentes/ReporteContenido';
import { ProveedorProyectos } from '../src/estado/proyectos';
import { documentoReporte } from '../src/componentes/DialogoReporte';
import { analizarReporte } from '@mdexa/core';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const proy = (nombre: string): Documento => parseMD(demo.replaceAll('Lanzamiento Portal de Clientes', nombre));
const docs = new Map([['a', proy('Alfa')], ['b', proy('Beta')], ['c', proy('Gamma')]]);
const F = fusionar([...docs].map(([clave, doc]) => ({ clave, nombre: doc.meta.proyecto, doc })));
const colores = coloresDeFusion(F);
const doc = F.doc, HOY = '2026-11-06';
const lista = filtrar(doc, filtrosVacios(), { k: 'inicio', asc: true }, { hoy: HOY });
const bl = (por: Agrupar) => armarBloques(lista, por, doc.actividades);
const sin = (h: string) => h.replaceAll('<!-- -->', '');
const acc = { notas() {}, imgs() {}, subs() {}, etq() {}, ir() {} };
const comun = { favs: new Set<number>(), onFav() {}, acc, onEditar() {}, msgVacio: 'vacío' };
const icono = (b: Parameters<typeof IconoBloque>[0]['b']) => <IconoBloque b={b} doc={doc} />;
const en = (x: React.ReactNode) => sin(renderToStaticMarkup(<ProveedorProyectos value={colores}>{x}</ProveedorProyectos>));
const clases = [...colores.values()];
const fuera = (x: React.ReactNode) => sin(renderToStaticMarkup(x));

describe('vistas del Portafolio: etiqueta y color de proyecto', () => {
  it('tres proyectos con tres colores distintos', () => expect(new Set(clases).size).toBe(3));

  it('Lista agrupada por proyecto: encabezado de proyecto, negocios como subnivel y etiqueta en cada fila', () => {
    const h = en(<Lista doc={doc} bloques={bl('proyecto')} texto="" orden={[{ k: 'inicio', asc: true }]} onOrden={() => {}} colsOcultas={new Set()} agrupaPorNegocio={false} hayAgrupacion colapsados={new Set()} onGrupo={() => {}} onEliminar={() => {}} onFiltrarEtq={() => {}} {...comun} />);
    for (const n of ['Alfa', 'Beta', 'Gamma']) expect(h).toMatch(new RegExp(`class="grupo  ?g-proy pfc\\d+  ?" data-g="proyecto:${n}"`));
    expect((h.match(/ g-sub /g) || []).length).toBeGreaterThanOrEqual(9);
    expect(h).toContain('pf-fila pfc');
    expect(h).toContain('class="pf-etq pfc');
    expect(h).not.toMatch(/>[^<]*Alfa › /);       // el prefijo del proyecto no se repite en lo que se ve
    expect(h).not.toContain('data-k="negocio"');   // sin columna Negocio: ya van los encabezados
  });
  it('un proyecto plegado oculta sus actividades', () => {
    const h = en(<Lista doc={doc} bloques={bl('proyecto')} texto="" orden={[{ k: 'inicio', asc: true }]} onOrden={() => {}} colsOcultas={new Set()} agrupaPorNegocio={false} hayAgrupacion colapsados={new Set(['proyecto:Alfa'])} onGrupo={() => {}} onEliminar={() => {}} onFiltrarEtq={() => {}} {...comun} />);
    expect(h).toContain('data-g="proyecto:Alfa"'); expect((h.match(/data-id="/g) || []).length).toBe(doc.actividades.length - docs.get('a')!.actividades.length);
  });
  it('fuera del Portafolio la Lista no cambia (sin colores ni etiquetas)', () => {
    const h = fuera(<Lista doc={docs.get('a')!} bloques={armarBloques(docs.get('a')!.actividades, 'negocio', docs.get('a')!.actividades)} texto="" orden={[{ k: 'inicio', asc: true }]} onOrden={() => {}} colsOcultas={new Set()} agrupaPorNegocio hayAgrupacion colapsados={new Set()} onGrupo={() => {}} onEliminar={() => {}} onFiltrarEtq={() => {}} {...comun} />);
    expect(h).not.toContain('pf-'); expect(h).not.toContain('pfc');
  });

  it('Tablero: carril por proyecto con color y tarjetas con etiqueta', () => {
    const h = en(<Tablero doc={doc} bloques={bl('proyecto')} texto="" agrupar="proyecto" ocultaBacklog={false} colapsados={new Set()} onGrupo={() => {}} icono={icono} {...comun} />);
    expect((h.match(/k-carril-cab[^"]*g-proy/g) || []).length).toBe(3);
    expect(h).toContain('k-tarjeta pf-t pfc'); expect(h).toContain('class="pf-etq pfc');
  });

  it('Línea de tiempo: bloque por proyecto con negocios dentro, filas y barras con el color', () => {
    const h = en(<Gantt doc={doc} bloques={bl('proyecto')} texto="" zoom="semana" hoy={HOY} colapsados={new Set()} onGrupo={() => {}} agrupaPorNegocio={false} icono={icono} {...comun} />);
    expect((h.match(/g-fila g-grupo g-proy/g) || []).length).toBe(3);
    expect((h.match(/g-fila g-grupo g-sub/g) || []).length).toBeGreaterThanOrEqual(9);
    expect(h).toContain('pf-gbar'); expect(h).toContain('pf-fila pfc');
  });
  it('Línea de tiempo: plegar un proyecto quita sus filas y sube las siguientes (alturas fijas)', () => {
    const abierto = en(<Gantt doc={doc} bloques={bl('proyecto')} texto="" zoom="semana" hoy={HOY} colapsados={new Set()} onGrupo={() => {}} agrupaPorNegocio={false} icono={icono} {...comun} />);
    const cerrado = en(<Gantt doc={doc} bloques={bl('proyecto')} texto="" zoom="semana" hoy={HOY} colapsados={new Set(['proyecto:Alfa'])} onGrupo={() => {}} agrupaPorNegocio={false} icono={icono} {...comun} />);
    const filas = (h: string) => (h.match(/class="g-fila e-/g) || []).length;
    expect(filas(abierto) - filas(cerrado)).toBe(docs.get('a')!.actividades.length);
  });

  it('Calendario: color en cada evento y leyenda de proyectos', () => {
    const h = en(<Calendario doc={doc} lista={lista} hoy={HOY} favs={new Set()} onEditar={() => {}} onNotas={() => {}} onNueva={() => {}} msgVacio="v" />);
    expect(h).toContain('class="pf-ley"'); expect(h).toContain('pf-chip pfc');
    for (const n of ['Alfa', 'Beta', 'Gamma']) expect(h).toContain(`title="Ocultar ${n}"`);
  });
  it('Carga: desglose por proyecto bajo cada persona', () => {
    const h = en(<Carga doc={doc} lista={lista} hoy={HOY} onIr={() => {}} msgVacio="v" />);
    expect(h).toContain('pf-cg-proy'); expect(h).toMatch(/pf-etq pfc\d+" title="\d+ actividad/);
  });
  it('Mis actividades: tarjetas con la etiqueta del proyecto', () => {
    const h = en(<Mias doc={doc} lista={lista} quien="marta" usuario="Ana" hoy={HOY} favs={new Set()} onFav={() => {}} acc={acc} onEditar={() => {}} onNombre={() => {}} hayFiltros={false} msgVacio="v" />);
    expect(h).toContain('pf-t pfc'); expect(h).toContain('class="pf-etq pfc');
    // cada sección de urgencia se parte por proyecto (con color y conteo) y el resumen cuenta por proyecto
    expect(h).toMatch(/class="m-proy pfc\d+" data-proyecto="Alfa"/); expect(h).toContain('class="pf-ley m-proys"');
    expect((h.match(/data-proyecto="Gamma"/g) || []).length).toBeGreaterThanOrEqual(2);
  });
  it('Mis actividades fuera del Portafolio no se parte por proyecto', () => {
    const d = docs.get('a')!, l = filtrar(d, filtrosVacios(), { k: 'inicio', asc: true }, { hoy: HOY });
    const h = fuera(<Mias doc={d} lista={l} quien="marta" usuario="Ana" hoy={HOY} favs={new Set()} onFav={() => {}} acc={acc} onEditar={() => {}} onNombre={() => {}} hayFiltros={false} msgVacio="v" />);
    expect(h).not.toContain('m-proy'); expect(h).not.toContain('pf-');
  });
  it('Panel de negocios: negocios agrupados bajo el proyecto', () => {
    const h = en(<PanelNegocios stats={statsNegocios(doc, lista, HOY)} total={doc.actividades.length} compacto={false} onCompacto={() => {}} activo="" filtra onElegir={() => {}} favs={null} />);
    expect((h.match(/class="nav-proy pfc/g) || []).length).toBe(3);
    expect(h).toContain('nav-neg pf-n pfc'); expect(h).not.toMatch(/>[^<]*Alfa › /);
  });
});

describe('reporte del Portafolio', () => {
  const x = analizarReporte(doc, HOY), bloques = bloquesProyectos(F, docs, HOY);
  it('resumen global arriba y un bloque por proyecto con su color', () => {
    const h = en(<ReporteContenido doc={doc} x={x} usuario="Ana" archivo="3" proyectos={bloques} />);
    expect(h.indexOf('Resumen general')).toBeLessThan(h.indexOf('Por proyecto'));
    expect((h.match(/class="pf-bloque pfc\d+"/g) || []).length).toBe(3);
    for (const n of ['Alfa', 'Beta', 'Gamma']) expect(h).toContain(`data-proyecto="${n}"`);
    expect(h).toContain('Próximos pasos');
  });
  it('sin proyectos (un solo archivo) el reporte no cambia', () => {
    expect(fuera(<ReporteContenido doc={doc} x={x} usuario="Ana" archivo="3" />)).not.toContain('Por proyecto');
  });
  it('el .html descargable lleva los colores de los proyectos', () => {
    const html = documentoReporte(doc, 'Ana', '3', bloques);
    expect(html).toContain('.pfc0{--pf:'); expect(html).toContain('pf-bloque');
    expect(documentoReporte(doc, 'Ana', '3')).not.toContain('.pfc0');
  });
});

import { cssPaletaProyectos } from '@mdexa/core';
import { useUI } from '../src/estado/ui';

describe('estilos y valores por defecto', () => {
  it('original.css lleva exactamente la paleta del core (claro, oscuro y tema del sistema)', () => {
    const css = readFileSync(new URL('../src/original/original.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toContain(cssPaletaProyectos('auto'));
  });
  const Agr = ({ pf }: { pf: boolean }) => { const ui = useUI(pf ? 'portafolio|p1' : 'a.md', 'X', pf ? { fusion: F, llaves: new Map() } : undefined); return <i>{`[${ui.agrupar}]`}</i>; };
  it('en el Portafolio se agrupa por proyecto salvo que la persona haya elegido otra cosa; fuera, por negocio', () => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() });
    expect(renderToStaticMarkup(<Agr pf />)).toContain('[proyecto]');
    expect(renderToStaticMarkup(<Agr pf={false} />)).toContain('[negocio]');
    localStorage.setItem('mdexa.agrupar|portafolio|p1', 'responsable');
    expect(renderToStaticMarkup(<Agr pf />)).toContain('[responsable]');
    expect(renderToStaticMarkup(<Agr pf={false} />)).toContain('[negocio]');   // lo elegido en el Portafolio no cambia la vista normal
    localStorage.setItem('mdexa.agrupar|portafolio|p1', '');
    expect(renderToStaticMarkup(<Agr pf />)).toContain('[]');
    vi.unstubAllGlobals();
  });
});

describe('estilos del color de proyecto no chocan con los del Portafolio', () => {
  it('ninguna clase .pf-* nueva se llama igual que una clase anterior (p. ej. .pf-barra, la barra de herramientas, pintaba de blanco las barras del Gantt)', () => {
    const css = readFileSync(new URL('../src/original/original.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const i = css.indexOf('/* Portafolio: etiqueta y color de cada proyecto');
    expect(i).toBeGreaterThan(0);
    const clases = (t: string) => new Set([...t.matchAll(/\.(pf-[a-z0-9-]+)/g)].map(m => m[1]));
    const antes = clases(css.slice(0, i)), nuevas = clases(css.slice(i));
    expect([...nuevas].filter(c => antes.has(c) && !['pf-card', 'pf-tit'].includes(c))).toEqual([]);   // pf-card y pf-tit sólo se combinan (.pf-card.pf-c)
  });
  it('las barras del Gantt no llevan clases que redefinan su fondo', () => {
    const h = en(<Gantt doc={doc} bloques={bl('proyecto')} texto="" zoom="semana" hoy={HOY} colapsados={new Set()} onGrupo={() => {}} agrupaPorNegocio={false} icono={icono} {...comun} />);
    expect(h).toMatch(/class="g-barra b-\w+ pf-gbar/);
    expect(h).not.toContain('pf-barra');
  });
});
