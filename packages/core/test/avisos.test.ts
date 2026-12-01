import { describe, expect, it } from 'vitest';
import { deshacer, historialVacio, registrarDeshacer, rehacer, agruparAvisos, borrarAviso, calcularNovedades, categoriasAvisos, crearSprint, documentoNuevo, estadoAviso, firmaAviso, foto, guardarAviso, marcarAviso, mencionaA, parseMD, personasConocidas, textoFechasAviso, toMD, VERSION_SIN_HITOS, type Documento } from '../src';

const MD = `# P

- Proyecto: P
- Meta inicio: 2026-10-01
- Meta fin: 2026-12-18
- Versión de MDexa: 18 (v1.37.1)

| ID | Negocio | Actividad | Tamaño | Inicio | Fin | Estado |
|---|---|---|---|---|---|---|
| 1 | Tienda | Uno | M | 2026-10-01 | 2026-10-09 | Planeado |

## Avisos

- A1 | Vacaciones | 2026-12-15 | 2026-12-19 | Ana López | 2026-12-01T10:00:00.000Z | pendiente | Viaje familiar.<br>@Luis cubre
- A2 | Guardias | 2026-12-07 |  | Sofía | 2026-12-01T11:00:00.000Z | hecha | Semana del 7: @Luis | soporte
- A3 | Vacaciones |  | 2026-11-20 | Marta | 2026-11-01T09:00:00.000Z | pendiente | Cierre de año
`;
const ya = new Date('2026-12-02T12:00:00.000Z'), hoy = '2026-12-02';
const doc = (): Documento => parseMD(MD);

describe('formato de avisos', () => {
  it('se lee y se escribe igual, sin subir la versión del formato', () => {
    const d = doc();
    expect(d.avisos).toEqual([
      { id: 1, categoria: 'Vacaciones', desde: '2026-12-15', hasta: '2026-12-19', autor: 'Ana López', fecha: '2026-12-01T10:00:00.000Z', hecha: false, texto: 'Viaje familiar.\n@Luis cubre' },
      { id: 2, categoria: 'Guardias', desde: '2026-12-07', hasta: '', autor: 'Sofía', fecha: '2026-12-01T11:00:00.000Z', hecha: true, texto: 'Semana del 7: @Luis | soporte' },
      { id: 3, categoria: 'Vacaciones', desde: '', hasta: '2026-11-20', autor: 'Marta', fecha: '2026-11-01T09:00:00.000Z', hecha: false, texto: 'Cierre de año' },
    ]);
    const t = toMD(d);
    expect(t).toContain('## Avisos'); expect(t).toContain('Versión de MDexa: 18');
    expect(parseMD(t).avisos).toEqual(d.avisos); expect(toMD(parseMD(t))).toBe(t);
    expect(d.meta.version).toBe(VERSION_SIN_HITOS);
  });
  it('una sección «Avisos» escrita a mano se conserva tal cual', () => {
    const d = parseMD(MD.replace(/- A1 .*\n/, '- Vacaciones de Ana, del 15 al 19\n'));
    expect(d.avisos).toEqual([]); expect(d.extra.join('\n')).toContain('Vacaciones de Ana');
    expect(toMD(d)).toContain('- Vacaciones de Ana, del 15 al 19');
  });
});

describe('reglas de los avisos', () => {
  it('estado: vigente, vencido por fecha y hecho', () => {
    const d = doc();
    expect(d.avisos.map(a => estadoAviso(a, hoy))).toEqual(['vigente', 'hecho', 'vencido']);
  });
  it('categorías dinámicas, agrupadas; los cerrados sólo si se piden', () => {
    const d = doc();
    expect(categoriasAvisos(d.avisos, hoy)).toEqual([{ nombre: 'Guardias', vigentes: 0, total: 1 }, { nombre: 'Vacaciones', vigentes: 1, total: 2 }]);
    expect(agruparAvisos(d.avisos, {}, hoy).map(g => [g.categoria, g.avisos.map(a => a.id)])).toEqual([['Vacaciones', [1]]]);
    expect(agruparAvisos(d.avisos, { conCerrados: true }, hoy).map(g => [g.categoria, g.avisos.map(a => a.id)])).toEqual([['Guardias', [2]], ['Vacaciones', [1, 3]]]);
    expect(agruparAvisos(d.avisos, { categoria: 'Guardias', conCerrados: true }, hoy)).toHaveLength(1);
  });
  it('crear: usa la categoría existente, valida y anota en la bitácora', () => {
    const d = doc();
    const r = guardarAviso(d, { categoria: '  vacaciones ', texto: ' Luis: 28 dic ', desde: '2026-12-28', hasta: '2027-01-02' }, 'Sofía', ya);
    if ('error' in r) throw new Error(r.error);
    expect(r.id).toBe(4); expect(r.doc.avisos[3]).toMatchObject({ categoria: 'Vacaciones', texto: 'Luis: 28 dic', autor: 'Sofía', hecha: false });
    expect(r.doc.bitacora.at(-1)).toMatchObject({ accion: 'aviso', act: null, autor: 'Sofía' }); expect(r.doc.bitacora.at(-1)!.detalle).toContain('Creó aviso «Vacaciones»');
    expect(guardarAviso(d, { categoria: 'Nueva', texto: 'x', desde: '', hasta: '' }, 'Sofía', ya)).toMatchObject({ id: 4 });
    for (const m of [{ categoria: '', texto: 'x', desde: '', hasta: '' }, { categoria: 'A', texto: '  ', desde: '', hasta: '' }, { categoria: 'A', texto: 'x', desde: '2026-12-10', hasta: '2026-12-01' }]) expect(guardarAviso(d, m, 'S', ya)).toHaveProperty('error');
  });
  it('editar conserva autor y fecha; sin cambios no anota nada; marcar y borrar quedan en la bitácora', () => {
    const d = doc(), antes = d.bitacora.length;
    expect(guardarAviso(d, { id: 1, categoria: 'Vacaciones', texto: d.avisos[0]!.texto, desde: '2026-12-15', hasta: '2026-12-19' }, 'Luis', ya)).toMatchObject({ doc: d });
    const e = guardarAviso(d, { id: 1, categoria: 'Permisos', texto: 'Cambió', desde: '', hasta: '' }, 'Luis', ya);
    if ('error' in e) throw new Error(e.error);
    expect(e.doc.avisos[0]).toMatchObject({ categoria: 'Permisos', autor: 'Ana López', fecha: '2026-12-01T10:00:00.000Z', desde: '', hasta: '' }); expect(e.doc.bitacora.length).toBe(antes + 1);
    const m = marcarAviso(d, 1, true, 'Luis', ya); expect(m.avisos[0]!.hecha).toBe(true); expect(marcarAviso(m, 1, true, 'Luis', ya)).toBe(m);
    expect(marcarAviso(m, 1, false, 'Luis', ya).bitacora.at(-1)!.detalle).toContain('Reabrió');
    const b = borrarAviso(d, 2, 'Luis', ya); expect(b.avisos.map(a => a.id)).toEqual([1, 3]); expect(b.bitacora.at(-1)!.detalle).toContain('Eliminó aviso «Guardias»');
    expect(guardarAviso(d, { id: 99, categoria: 'A', texto: 'x', desde: '', hasta: '' }, 'S', ya)).toHaveProperty('error');
  });
  it('fechas en una frase y personas que se pueden mencionar', () => {
    const f = (x: string) => x.slice(5); const d = doc();
    expect(d.avisos.map(a => textoFechasAviso(a, f))).toEqual(['12-15 – 12-19', 'desde 12-07', 'hasta 11-20']);
    expect(personasConocidas(d, 'Luis')).toEqual(expect.arrayContaining(['Ana López', 'Marta', 'Luis', 'Sofía']));
  });
});

describe('deshacer avisos', () => {
  it('deshacer y rehacer también cubren los avisos', () => {
    const d0 = doc(), r = guardarAviso(d0, { categoria: 'Guardias', texto: 'Nueva guardia', desde: '', hasta: '' }, 'Sofía', ya);
    if ('error' in r) throw new Error(r.error);
    let h = registrarDeshacer(historialVacio(), d0);
    h = registrarDeshacer(h, r.doc);
    const u = deshacer(h, r.doc); expect(u?.doc.avisos).toHaveLength(3);
    const v = u && rehacer(u.h, u.doc); expect(v?.doc.avisos).toHaveLength(4);
  });
});

describe('avisos y novedades', () => {
  it('sólo cuentan los vigentes que no has visto; editar uno lo vuelve a marcar; las menciones se distinguen', () => {
    const d = doc(), visto = foto(d.actividades, d.hitos);
    const n = calcularNovedades(d, visto, new Set(), 'Luis', new Set(), hoy);
    expect(n.avisos.map(a => a.id)).toEqual([1]); expect(n.avisosMenciones.map(a => a.id)).toEqual([1]); expect(n.total).toBe(1);
    expect(mencionaA({ act: 0, fecha: '', autor: '', texto: d.avisos[0]!.texto }, 'Luis', ['Luis'])).toBe(true);
    const vistos = new Set(d.avisos.map(firmaAviso));
    expect(calcularNovedades(d, visto, new Set(), 'Luis', vistos, hoy).total).toBe(0);
    const e = guardarAviso(d, { id: 1, categoria: 'Vacaciones', texto: 'Otro texto', desde: '2026-12-15', hasta: '2026-12-19' }, 'Ana López', ya);
    if ('error' in e) throw new Error(e.error);
    expect(calcularNovedades(e.doc, visto, new Set(), 'Luis', vistos, hoy).avisos.map(a => a.id)).toEqual([1]);
    expect(calcularNovedades(d, null, new Set(), 'Luis', new Set(), hoy).total).toBe(0);
  });
  it('un sprint nuevo conserva los avisos vigentes (si se pide) y un archivo nuevo empieza sin avisos', () => {
    expect(documentoNuevo({ proyecto: 'N', inicio: '', fin: '' }).avisos).toEqual([]);
    const s = crearSprint(doc(), { nombre: 'Sprint', inicio: '2026-12-02', fin: '2026-12-20', estados: ['Planeado'], negocios: ['Tienda'], notas: false, quitarFechas: false, reiniciar: false }, 'Sofía', 'p.md', ya);
    expect(s.avisos.map(a => a.id)).toEqual([1]);
    const sin = crearSprint(doc(), { nombre: 'Sprint', inicio: '2026-12-02', fin: '2026-12-20', estados: ['Planeado'], negocios: ['Tienda'], notas: false, avisos: false, quitarFechas: false, reiniciar: false }, 'Sofía', 'p.md', ya);
    expect(sin.avisos).toEqual([]);
  });
});
