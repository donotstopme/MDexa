import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseMD } from '@mdexa/core';
import type { OrigenVista, ProyectoVista } from '../src/estado/portafolio';
import { TableroProyectos, ordenarFilas } from '../src/componentes/portafolio/TableroProyectos';
import { BarraPortafolio, VacioPortafolio } from '../src/componentes/portafolio/BarraPortafolio';
import { describirEstado } from '../src/componentes/Banner';
import { cambiarIdioma } from '../src/estado/idioma';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sin = (h: string) => h.replaceAll('<!-- -->', '');
const proy = (ref: string, origen: string, nombre: string, extra = '', cabeza = ''): ProyectoVista => {
  const texto = demo.replaceAll('Lanzamiento Portal de Clientes', nombre).replace('- Meta fin: 2026-12-18\n', '- Meta fin: 2026-12-18\n' + cabeza) + extra;
  return { ref, origen, archivo: ref.split('/').pop()! + '.md', modificado: 1, texto, doc: parseMD(texto), error: '', nombre };
};
const o = (id: string, estado: OrigenVista['estado'], proyectos: ProyectoVista[] = [], tipo: 'archivo' | 'carpeta' = 'archivo'): OrigenVista => ({ origen: { id, tipo, nombre: id }, estado, proyectos });
const nada = () => {};
const AHORA = Date.parse('2026-11-06T12:00:00');
const tablero = (proyectos: ProyectoVista[], origenes: OrigenVista[], orden: 'atraso' | 'nombre' | 'avance' = 'atraso') =>
  sin(renderToStaticMarkup(<TableroProyectos proyectos={proyectos} origenes={origenes} hoy="2026-11-06" ahora={AHORA} orden={orden} onOrden={nada} onAbrir={nada} onQuitar={nada} onReconfirmar={nada} />));

describe('Tablero de proyectos', () => {
  const a = proy('a', 'a', 'Alfa'), b = proy('c/b', 'c', 'Beta');
  it('una tarjeta por proyecto con nombre, archivo, barras, cifras y botones', () => {
    const h = tablero([a, b], [o('a', 'ok', [a]), o('c', 'ok', [b], 'carpeta')]);
    expect((h.match(/class="card pf-card"/g) || []).length).toBe(2);
    for (const s of ['Alfa', 'Beta', 'a.md', 'Tiempo', 'Terminadas', 'Vencidas: ', 'Bloqueadas: ', 'Abrir proyecto', 'Quitar del portafolio', 'avance global']) expect(h).toContain(s);
    expect(h).toContain('class="bar"'); expect(h).toContain('f-verde');
  });
  it('totales: proyectos, actividades, vencidas, bloqueadas y avance', () => {
    const h = tablero([a, b], [o('a', 'ok', [a]), o('c', 'ok', [b], 'carpeta')]);
    const n = parseMD(demo).actividades.length * 2;
    expect(h).toMatch(/<b>2<\/b><span>proyectos<\/span>/); expect(h).toContain(`<b>${n}</b><span>actividades</span>`);
    expect(h).toContain('Ordenar por');
  });
  it('muestra quién edita (candado vigente), los próximos hitos y los avisos vigentes', () => {
    const c = proy('e', 'e', 'Editado', '\n## Hitos\n\n- H1 | 2026-11-20 | Salida a piloto | Producto |  | Primer corte\n\n## Avisos\n\n- A1 | Vacaciones | 2026-11-01 | 2026-11-30 | Ana | 2026-11-01 10:00 | pendiente | Equipo fuera\n',
      `- En edición: Ana | ${new Date(AHORA - 60e3).toISOString()} | ${new Date(AHORA - 30e3).toISOString()}\n`);
    const h = tablero([c], [o('e', 'ok', [c])]);
    expect(h).toContain('Ana está editando'); expect(h).toContain('Próximos hitos'); expect(h).toContain('Salida a piloto'); expect(h).toContain('Avisos vigentes del equipo');
    expect(tablero([a], [o('a', 'ok', [a])])).not.toContain('está editando');
  });
  it('origen en «permiso» o «falta»: aviso con su botón, y un origen vacío también se ve', () => {
    const p = tablero([], [o('x', 'permiso', [], 'carpeta')]);
    expect(p).toContain('Falta el permiso para leer la carpeta «x»'); expect(p).toContain('Reconfirmar permiso'); expect(p).toContain('Quitar del portafolio');
    const f = tablero([], [o('y', 'falta')]);
    expect(f).toContain('No se encuentra «y»'); expect(f).not.toContain('Reconfirmar permiso');
    const con = tablero([a], [o('a', 'permiso', [a])]);
    expect(con).toContain('Alfa'); expect(con).toContain('Reconfirmar permiso'); expect(con).toContain('disabled');
  });
  it('proyecto que no se interpretó: tarjeta con el error y sin «Abrir proyecto»', () => {
    const malo: ProyectoVista = { ref: 'm', origen: 'm', archivo: 'm.md', modificado: 1, texto: 'x', doc: null, error: 'No parece un archivo de MDexa.', nombre: 'm' };
    const h = tablero([malo], [o('m', 'ok', [malo])]);
    expect(h).toContain('pf-error'); expect(h).toContain('No parece un archivo de MDexa.'); expect(h).not.toContain('Abrir proyecto');
  });
  it('orden: nombre, y los atrasados primero', () => {
    const f = (n: string, cls: 'es-rojo' | 'es-verde', v: number) => ({ p: { nombre: n }, r: { ritmo: { cls }, conteos: { vencidas: v }, avance: { pct: 50 } } as never });
    expect(ordenarFilas([f('B', 'es-verde', 0), f('A', 'es-rojo', 2), f('C', 'es-rojo', 5)], 'atraso').map(x => x.p.nombre)).toEqual(['C', 'A', 'B']);
    expect(ordenarFilas([f('B', 'es-verde', 0), f('A', 'es-rojo', 2)], 'nombre').map(x => x.p.nombre)).toEqual(['A', 'B']);
    const h = tablero([b, a], [o('a', 'ok', [a]), o('c', 'ok', [b], 'carpeta')], 'nombre');
    expect(h.indexOf('Alfa')).toBeLessThan(h.indexOf('Beta'));
  });
  it('en inglés se traduce lo que se ve', () => {
    cambiarIdioma('en');
    try {
      const h = tablero([a], [o('a', 'permiso', [a])]);
      for (const s of ['Open project', 'Remove from portfolio', 'Reconfirm permission', 'overall progress', 'Overdue: ']) expect(h + '').toContain(s === 'Overdue: ' ? 'Overdue' : s);
      expect(h).not.toContain('Abrir proyecto');
    } finally { cambiarIdioma('es'); }
  });
});

describe('Barra y estado del Portafolio', () => {
  it('barra: selector, nuevo, agregar archivos y carpeta, refrescar y hora', () => {
    const h = sin(renderToStaticMarkup(<BarraPortafolio portafolios={[{ id: 'p', nombre: 'Mis proyectos', origenes: [] }]} activoId="p" cargando={false} ultimaLectura={AHORA} disponible
      onElegir={nada} onNuevo={nada} onRenombrar={nada} onEliminar={nada} onArchivos={nada} onCarpeta={nada} onRefrescar={nada} onImportar={nada} onExportar={nada} onNuevoProyecto={nada} puedeCrear />));
    for (const s of ['Mis proyectos', 'Nuevo portafolio', 'Renombrar portafolio', 'Eliminar portafolio', 'Agregar archivos', 'Agregar carpeta', 'Nuevo proyecto', 'Importar portafolio', 'Exportar portafolio', 'Refrescar', 'Leído ']) expect(h).toContain(s);
  });
  it('estado vacío: explicación y los dos botones; sin File System Access los desactiva', () => {
    const h = renderToStaticMarkup(<VacioPortafolio disponible={false} onArchivos={nada} onCarpeta={nada} onNuevoProyecto={nada} onImportar={nada} />);
    expect(h).toContain('Tus proyectos en un solo lugar'); expect(h).toContain('Agregar archivos'); expect(h).toContain('Agregar carpeta'); expect(h).toContain('disabled'); expect(h).toContain('Chrome o Edge');
  });
  const base = { hayArchivo: true, modo: 'lectura' as const, masNuevo: false, versionArchivo: '19', puedeEscribir: true, candado: null, usuario: 'Ana', guardado: null, puedeDeshacer: false, puedeRehacer: false,
    onTomar: nada, onSoltar: nada, onLiberar: nada, onDeshacer: nada, onRehacer: nada, onAbrir: nada };
  const pfBanner = (x: Partial<NonNullable<Parameters<typeof describirEstado>[0]['portafolio']>> = {}) =>
    ({ proyectos: 3, hayProyecto: true, onVolver: nada, tomados: 0, minutos: 5, onSoltarTodos: nada, puedeDeshacer: false, puedeRehacer: false, onDeshacer: nada, onRehacer: nada, ...x });
  it('el banner del Portafolio sin proyectos tomados es «solo» y ofrece volver; no dice «sólo lectura»', () => {
    const d = describirEstado({ ...base, portafolio: pfBanner() });
    expect(d.cls).toBe('solo');
    const h = sin(renderToStaticMarkup(<>{d.titulo}{d.detalle}{d.acciones}</>));
    expect(h).toContain('Portafolio · 3 proyectos'); expect(h).toContain('Volver al proyecto'); expect(h).toContain('Cada proyecto se toma solo'); expect(h).not.toContain('Sólo lectura');
    expect(h).not.toContain('Soltar todos'); expect(h).toContain('disabled');
  });
  it('con proyectos tomados el banner es «mio», cuenta cuántos y ofrece Soltar todos y deshacer', () => {
    const d = describirEstado({ ...base, portafolio: pfBanner({ tomados: 2, puedeDeshacer: true }) });
    expect(d.cls).toBe('mio');
    const h = sin(renderToStaticMarkup(<>{d.titulo}{d.detalle}{d.acciones}</>));
    expect(h).toContain('Editando 2 de 3 proyectos'); expect(h).toContain('Soltar todos'); expect(h).toContain('tras 5 min'); expect(h).toContain('aria-label="Deshacer"');
    cambiarIdioma('en');
    try {
      const e = describirEstado({ ...base, portafolio: pfBanner({ tomados: 1 }) });
      expect(sin(renderToStaticMarkup(<>{e.titulo}{e.acciones}</>))).toContain('Editing 1 of 3 projects');
    } finally { cambiarIdioma('es'); }
  });
  it('tarjetas con edición: estado de candado y botones Tomar y Soltar', () => {
    const a = proy('a', 'a', 'Alfa'), b = proy('b', 'b', 'Beta'), c = proy('c', 'c', 'Gamma'), d = proy('d', 'd', 'Delta');
    const otro = proy('o', 'o', 'Otro', '', `- En edición: Luis | ${new Date(AHORA - 60e3).toISOString()} | ${new Date(AHORA - 30e3).toISOString()}\n`);
    const propio = proy('p', 'p', 'Propio', '', `- En edición: Ana | ${new Date(AHORA - 60e3).toISOString()} | ${new Date(AHORA - 30e3).toISOString()}\n`);
    const ps = [a, b, c, d, otro, propio];
    const ed = { tomados: new Map([['a', new Date(AHORA).toISOString()]]), sinPermiso: new Set(['c']), usuario: 'Ana', inactividadMin: 5, onTomar: nada, onSoltar: nada };
    const h = sin(renderToStaticMarkup(<TableroProyectos proyectos={ps} origenes={ps.map(p => o(p.ref, 'ok', [p]))} hoy="2026-11-06" ahora={AHORA} orden="nombre" onOrden={nada} onAbrir={nada} onQuitar={nada} onReconfirmar={nada} edicion={ed} />));
    const tarj = (ref: string) => h.split('<article').find(x => x.includes(`data-ref="${ref}"`))!;
    expect(tarj('a')).toContain('Tomado por ti desde'); expect(tarj('a')).toContain('Soltar'); expect(tarj('a')).not.toContain('Tomar<'); expect(tarj('a')).toContain('pf-tomado');
    expect(tarj('b')).toContain('Libre para editar'); expect(tarj('b')).toContain('Tomar');
    expect(tarj('c')).toContain('Sin permiso de escritura'); expect(tarj('o')).toContain('Luis está editando'); expect(tarj('o')).toContain('Tomar');
    expect(tarj('p')).toContain('Quedó tomado a tu nombre'); expect(tarj('p')).toContain('Soltar');
    expect(tarj('a')).toContain('Abrir proyecto');
    // sin edición (como antes) no hay botones de candado
    expect(tablero([a], [o('a', 'ok', [a])])).not.toContain('Libre para editar');
  });
});
