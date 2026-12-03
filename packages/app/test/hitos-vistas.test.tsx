import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { coloresDeFusion, filtrar, filtrosVacios, fusionar, guardarHito, parseMD, proyectoDeHito, type Documento } from '@mdexa/core';
import { Calendario } from '../src/vistas/Calendario';
import { Gantt } from '../src/vistas/Gantt';
import { DialogoHitos } from '../src/componentes/DialogoHitos';
import { ProveedorProyectos } from '../src/estado/proyectos';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const proy = (nombre: string, hito: boolean): Documento => {
  const d = parseMD(demo.replaceAll('Lanzamiento Portal de Clientes', nombre));
  if (!hito) return d;
  const r = guardarHito(d, { nombre: 'Entrega', fecha: '2026-11-20', descripcion: '', negocios: [d.actividades[0]!.negocio], cumplido: '', depende: [] } as never, 'Ana');
  return 'doc' in r ? r.doc : d;
};
const docs = new Map([['a', proy('Alfa', true)], ['b', proy('Beta', true)], ['c', proy('Gamma', false)]]);
const F = fusionar([...docs].map(([clave, doc]) => ({ clave, nombre: doc.meta.proyecto, doc })));
const colores = coloresDeFusion(F), doc = F.doc, HOY = '2026-11-06';
const sin = (h: string) => h.replaceAll('<!-- -->', '');
const en = (x: React.ReactNode) => sin(renderToStaticMarkup(<ProveedorProyectos value={colores}>{x}</ProveedorProyectos>));
const lista = filtrar(doc, filtrosVacios(), { k: 'inicio', asc: true }, { hoy: HOY });
const nada = () => {};
const proyectoDe = (h: { id: number }) => F.nombres.get(F.origenHito.get(h.id)!.clave) ?? '';

describe('hitos en el Portafolio: ventana y vistas', () => {
  it('la ventana agrupa por proyecto con su color y distingue los hitos del mismo nombre', () => {
    const h = en(<DialogoHitos doc={doc} editando proyectoDe={proyectoDe} onNuevo={nada} onEditarHito={nada} onCumplir={nada} onBorrar={nada} onIncluir={nada} onCerrar={nada} />);
    expect(h).toMatch(/class="grupo g-proy pfc\d+" data-proyecto="Alfa"/);
    expect(h).toMatch(/class="grupo g-proy pfc\d+" data-proyecto="Beta"/);
    expect(h).not.toContain('data-proyecto="Gamma"'); // sin hitos no hay bloque
    expect(h).toContain('Entrega (Alfa)'); expect(h).toContain('Entrega (Beta)');
    expect(h).toContain('Nuevo hito'); expect(h).toContain('Eliminar hito');
    expect(h.indexOf('data-proyecto="Alfa"')).toBeLessThan(h.indexOf('data-proyecto="Beta"'));
  });

  it('sin Portafolio la ventana queda como siempre (sin bloques de proyecto)', () => {
    const solo = proy('Solo', true);
    const h = sin(renderToStaticMarkup(<DialogoHitos doc={solo} editando onNuevo={nada} onEditarHito={nada} onCumplir={nada} onBorrar={nada} onIncluir={nada} onCerrar={nada} />));
    expect(h).not.toContain('g-proy'); expect(h).not.toContain('pfc');
    expect(h).toContain('data-hito=');
  });

  it('Gantt y Calendario marcan cada hito con el color y el nombre de su proyecto', () => {
    const g = en(<Gantt doc={doc} bloques={[{ g: '', titulo: '', items: lista } as never]} texto="" zoom="semana" hoy={HOY} hitos={doc.hitos} colapsados={new Set()} onGrupo={nada} agrupaPorNegocio={false} icono={() => null} favs={new Set()} onFav={nada} acc={{ notas: nada, imgs: nada, subs: nada, etq: nada, ir: nada }} onEditar={nada} msgVacio="" />);
    expect((g.match(/g-rombo [^"]*pf-h pfc\d+/g) || []).length).toBe(2);
    expect(g).toContain('Proyecto: Alfa'); expect(g).toContain('Proyecto: Beta');
    const c = en(<Calendario doc={doc} lista={lista} hoy={HOY} edicion={undefined} novIds={{}} favs={new Set()} onEditar={nada} onNotas={nada} onNueva={nada} aviso={nada} hitos={doc.hitos} msgVacio="" />);
    // el calendario muestra el mes de hoy; el hito cae en noviembre de 2026
    expect((c.match(/c-hito [^"]*pf-h pfc\d+/g) || []).length).toBe(2);
    expect(doc.hitos.map(proyectoDeHito).sort()).toEqual(['Alfa', 'Beta']);
  });
});
