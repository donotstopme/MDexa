import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { esArchivoMDexa, hitoCompatible, fusionar, parseMD, resumenProyecto, toMD } from '../src';

const leer = (n: string) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const B = `# B

- Proyecto: Beta
- Meta inicio: 2026-09-01
- Meta fin: 2026-11-30
- Versión de MDexa: 18 (v1.34.1)

| ID | Negocio | Actividad | Tamaño | Prioridad | Responsable | Inicio | Fin | Estado | Terminada | Etiquetas | Depende de | Repite | Hito |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Web | Uno | M | Alta | Ana | 2026-09-01 | 2026-09-10 | Terminado | 2026-09-09 | x |  |  | H1 |
| 2 |  | Dos | S | Media | Luis | 2026-09-11 | 2026-09-20 | En progreso |  |  | #1, #99 |  |  |
| 3 | Web | Tres |  |  |  |  | 2026-10-01 | Planeado |  |  | #2 |  |  |
| 4 | Web | Cuatro |  |  |  |  |  | Backlog |  |  |  |  |  |

## Hitos

- H1 | 2026-09-30 | Entrega | Web | | Primera
- H2 | 2026-12-01 | Cierre | | | 

## Notas

- #2 | 2026-09-12 | Ana | hola

## Subtareas

- #1 [x] paso

## Etiquetas

- x | rojo

## Avisos

- A1 | General | | | Ana | 2026-09-01 10:00 | pendiente | Ojo
- A2 | General | | 2026-09-05 | Ana | 2026-09-01 10:00 | pendiente | Viejo
`;

describe('esArchivoMDexa', () => {
  it('acepta archivos de MDexa', () => {
    expect(esArchivoMDexa(leer('proyecto.md'))).toBe(true);
    expect(esArchivoMDexa(leer('demo.md'))).toBe(true);
    expect(esArchivoMDexa(readFileSync(new URL('../../../ejemplos/proyecto-demo.md', import.meta.url), 'utf8'))).toBe(true);
    expect(esArchivoMDexa(B)).toBe(true);
  });
  it('rechaza otros textos', () => {
    expect(esArchivoMDexa('# Mi README\n\nInstala con npm.\n\n| a | b |\n|---|---|\n| 1 | 2 |')).toBe(false);
    expect(esArchivoMDexa('- Proyecto: X\n\nsin tabla')).toBe(false);
    expect(esArchivoMDexa('')).toBe(false);
  });
});

describe('resumenProyecto', () => {
  const d = parseMD(B);
  it('calcula conteos y avance', () => {
    const r = resumenProyecto(d, '2026-10-15', Date.parse('2026-10-15T00:00:00Z'));
    expect(r.nombre).toBe('Beta');
    expect(r.metaInicio).toBe('2026-09-01'); expect(r.metaFin).toBe('2026-11-30');
    expect(r.conteos).toEqual({ total: 4, backlog: 1, planeadas: 1, enProgreso: 1, terminadas: 1, canceladas: 0, vencidas: 2, bloqueadas: 1 });
    expect(r.avance).toEqual({ pct: 33, terminadas: 1, medibles: 3 });
    expect(r.tiempoPct).toBe(Math.round(45 * 100 / 91));
    expect(r.ritmo?.txt).toBe('Atrasado');
    expect(r.proximosHitos).toEqual([{ id: 2, nombre: 'Cierre', fecha: '2026-12-01', estado: 'En tiempo', pct: 0 }]);
    expect(r.editando).toBeNull();
    expect(r.avisosVigentes).toBe(1);
  });
  it('próximos hitos: el cumplido no cuenta, el vencido sí', () => {
    expect(resumenProyecto(d, '2026-12-05').proximosHitos.map(h => [h.nombre, h.estado])).toEqual([['Cierre', 'Vencido']]);
  });
  it('candado vigente', () => {
    const c = parseMD(leer('proyecto.md'));
    const t = Date.parse(c.candado!.latido);
    expect(resumenProyecto(c, '2026-11-03', t + 60e3).editando).toEqual({ usuario: 'Ana', desde: c.candado!.desde });
    expect(resumenProyecto(c, '2026-11-03', t + 10 * 60e3).editando).toBeNull();
  });
});

describe('fusionar', () => {
  const a = parseMD(leer('proyecto.md')), b = parseMD(B);
  const f = fusionar([{ clave: 'a', nombre: 'Alfa', doc: a }, { clave: 'b', nombre: 'Beta', doc: b }]);
  it('ids únicos y mapa', () => {
    const ids = f.doc.actividades.map(x => x.id);
    expect(ids).toEqual(ids.map((_, i) => i + 1));
    expect(f.origen.size).toBe(ids.length);
    const n = a.actividades.length;
    expect(f.origen.get(1)).toEqual({ clave: 'a', id: a.actividades[0].id });
    expect(f.origen.get(n + 1)).toEqual({ clave: 'b', id: 1 });
    expect(f.doc.actividades[n + 1].actividad).toBe('Dos');
  });
  it('negocios con prefijo', () => {
    const n = a.actividades.length;
    expect(f.doc.actividades[0].negocio).toBe('Alfa › ' + a.actividades[0].negocio);
    expect(f.doc.actividades[n].negocio).toBe('Beta › Web');
    expect(f.doc.actividades[n + 1].negocio).toBe('Beta');
  });
  it('dependencias dentro del proyecto, ignorando rotas', () => {
    const n = a.actividades.length;
    expect(f.doc.actividades[n + 1].depende).toEqual([n + 1]);
    expect(f.doc.actividades[n + 2].depende).toEqual([n + 2]);
    a.actividades.forEach((x, i) => expect(f.doc.actividades[i].depende.length).toBe(x.depende.length));
  });
  it('hitos, notas, subtareas, colores y meta', () => {
    const n = a.actividades.length, h = f.doc.hitos.find(x => x.nombre === 'Entrega')!;
    expect(h.negocios).toEqual(['Beta › Web']);
    expect(f.doc.actividades[n].hito).toBe(h.id);
    expect(new Set(f.doc.hitos.map(x => x.id)).size).toBe(f.doc.hitos.length);
    expect(f.doc.notas.find(x => x.texto === 'hola')!.act).toBe(n + 2);
    expect(f.doc.actividades[n].subtareas).toEqual([{ t: 'paso', ok: true }]);
    expect(f.doc.coloresEtq['x']).toBe('rojo');
    expect(f.doc.meta).toMatchObject({ proyecto: 'Portafolio', inicio: '2026-09-01', fin: '2026-12-15' });
    expect(f.doc.candado).toBeNull();
    expect(f.doc.bitacora.length).toBe(a.bitacora.length + b.bitacora.length);
    expect(f.doc.avisos.length).toBe(a.avisos.length + b.avisos.length);
    expect(new Set(f.doc.avisos.map(x => x.id)).size).toBe(f.doc.avisos.length);
  });
  it('mismo nombre se distingue y se puede serializar', () => {
    const g = fusionar([{ clave: 'a', nombre: 'Beta', doc: b }, { clave: 'b', nombre: 'Beta', doc: b }]);
    expect(g.doc.actividades[0].negocio).toBe('Beta › Web');
    expect(g.doc.actividades[4].negocio).toBe('Beta (2) › Web');
    const otra = parseMD(toMD(f.doc));
    expect(otra.actividades.length).toBe(f.doc.actividades.length);
  });
  it('hito sin negocios sólo encaja con las actividades de su proyecto', () => {
    const h = f.doc.hitos.find(x => x.nombre === 'Cierre')!;
    expect(h.negocios.every(n => n === 'Beta' || n.startsWith('Beta › '))).toBe(true);
    expect(h.negocios).toEqual(expect.arrayContaining(['Beta', 'Beta › Web']));
    const g = fusionar([{ clave: 'b', nombre: 'Beta', doc: b }, { clave: 'a', nombre: 'Alfa', doc: a }]);
    const hc = g.doc.hitos.find(x => x.nombre === 'Cierre')!;
    const ok = g.doc.actividades.filter(x => hitoCompatible(hc, x.negocio));
    expect(ok.length).toBe(b.actividades.length);
    expect(ok.every(x => g.origen.get(x.id)!.clave === 'b')).toBe(true);
  });
  it('meta vacía si ninguno tiene', () => {
    const v = { ...b, meta: { ...b.meta, inicio: '', fin: '' } };
    expect(fusionar([{ clave: 'x', nombre: 'V', doc: v }]).doc.meta).toMatchObject({ inicio: '', fin: '' });
  });
});

describe('fusionar con ids previos', () => {
  const a = parseMD(leer('proyecto.md')), b = parseMD(B);
  it('conserva los ids aunque el primer proyecto gane o pierda actividades; lo nuevo va por encima del mayor', () => {
    const f1 = fusionar([{ clave: 'a', nombre: 'Alfa', doc: a }, { clave: 'b', nombre: 'Beta', doc: b }]);
    const idsB = [...f1.origen].filter(([, v]) => v.clave === 'b').map(([k]) => k);
    const nueva = { ...a.actividades[0], id: 9999 };
    const f2 = fusionar([{ clave: 'a', nombre: 'Alfa', doc: { ...a, actividades: [...a.actividades, nueva] } }, { clave: 'b', nombre: 'Beta', doc: b }], f1);
    expect([...f2.origen].filter(([, v]) => v.clave === 'b').map(([k]) => k)).toEqual(idsB);
    const max = Math.max(...f1.origen.keys());
    expect(f2.origen.get(max + 1)).toEqual({ clave: 'a', id: 9999 });
    const f3 = fusionar([{ clave: 'b', nombre: 'Beta', doc: b }], f2);
    expect([...f3.origen.keys()].sort((x, y) => x - y)).toEqual([...idsB].sort((x, y) => x - y));
  });
});
