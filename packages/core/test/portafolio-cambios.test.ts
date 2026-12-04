import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  agregarNota, aplicarCambioFusion, aplicarCambioFusionDetalle, borrarHito, conColorEtiqueta, conEstado, conSubtareas, fusionar, guardarHito, hayCambios,
  loteEliminar, loteEstado, loteFechas, loteNegocio, lotePrioridad, loteResponsable, loteTamano, moverHito, parseMD, ponerEtiqueta, proyectosAfectados,
  quitarNota, restringir, type Actividad, type Documento, type Fusion,
} from '../src';

const AHORA = new Date('2026-10-05T10:00:00.000Z');
const leer = (n: string) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');

const CAB = (p: string) => `# ${p}

- Proyecto: ${p}
- Meta inicio: 2026-09-01
- Meta fin: 2026-11-30
- Versión de MDexa: 19 (v1.40.0)

| ID | Negocio | Actividad | Tamaño | Prioridad | Responsable | Inicio | Fin | Estado | Terminada | Etiquetas | Depende de | Repite | Hito |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
`;
const ALFA = CAB('Alfa') + `| 1 | Web | Uno | M | Alta | Ana | 2026-09-01 | 2026-09-10 | Terminado | 2026-09-09 | x |  |  | H1 |
| 2 |  | Dos | S | Media | Luis | 2026-09-11 | 2026-09-20 | En progreso |  | y |  #1 |  |  |
| 3 | Web | Tres |  |  |  |  | 2026-10-01 | Planeado |  |  | #2, #1 |  | H1 |
| 4 | Api | Cuatro |  | Baja | Ana |  |  | Backlog |  |  | #3 |  |  |

## Hitos

- H1 | 2026-09-30 | Entrega | Web | | Primera
- H2 | 2026-12-01 | Cierre | | | 

## Dependencias de hitos

- H2 | H1

## Notas

- #2 | 2026-09-12T10:00:00.000Z | Ana | hola
- #2 | 2026-09-13T10:00:00.000Z | Luis | segunda
- #4 | 2026-09-14T10:00:00.000Z | Ana | otra

## Subtareas

- #1 [x] paso
- #1 [ ] otro

## Etiquetas

- x | rojo
`;
const BETA = CAB('Beta') + `| 1 | Web | Uno | M | Alta | Ana | 2026-09-01 | 2026-09-10 | Terminado | 2026-09-09 | x |  |  | H1 |
| 2 |  | Dos | S | Media | Luis | 2026-09-11 | 2026-09-20 | En progreso |  |  | #1 |  |  |
| 3 | Web | Tres |  |  |  |  | 2026-10-01 | Planeado |  |  | #2 |  |  |
| 4 | Web | Cuatro |  |  |  |  |  | Backlog |  |  |  |  |  |

## Hitos

- H1 | 2026-09-30 | Entrega | Web | | Primera

## Notas

- #2 | 2026-09-12T10:00:00.000Z | Ana | hola
- #1 | 2026-09-13T10:00:00.000Z | Luis | beta uno

## Imágenes

- #1 | 2026-09-13T10:00:00.000Z | Luis | ![foto](imagenes/foto.png)

## Etiquetas

- x | verde
`;
const TEXTOS: Record<string, string> = { alfa: ALFA, beta: BETA, gamma: leer('proyecto.md') };
const NOMBRES: Record<string, string> = { alfa: 'Alfa', beta: 'Beta', gamma: 'Gamma' };
const CLAVES = Object.keys(TEXTOS);
const docs = (): Record<string, Documento> => Object.fromEntries(CLAVES.map(c => [c, parseMD(TEXTOS[c])]));
const fusionDe = (d: Record<string, Documento>): Fusion => fusionar(CLAVES.map(c => ({ clave: c, nombre: NOMBRES[c], doc: d[c] })));

/** Lo que una operación necesita saber del proyecto: cómo se llaman sus ids y negocios en el documento donde se aplica */
interface Ctx { id: (orig: number) => number; hito: (orig: number) => number; neg: (n: string) => string }

/** Aplica `fn` por las dos vías y compara; devuelve el resultado combinado */
function comparar(clave: string, fn: (d: Documento, c: Ctx) => Documento, normaliza: (d: Documento) => Documento = x => x) {
  const base = docs(), f = fusionDe(base), orig = base[clave];
  const idF = (o: number) => [...f.origen].find(([, v]) => v.clave === clave && v.id === o)![0];
  const hF = (o: number) => [...f.origenHito].find(([, v]) => v.clave === clave && v.id === o)![0];
  const antes = restringir(f, clave);
  const despues = fn(antes, { id: idF, hito: hF, neg: n => (n ? `${NOMBRES[clave]} › ${n}` : NOMBRES[clave]) });
  const directo = fn(orig, { id: o => o, hito: o => o, neg: n => n });
  const via = aplicarCambioFusion(f, clave, antes, despues, orig);
  expect(normaliza(via)).toEqual(normaliza(directo));
  // los demás proyectos no se tocan
  for (const c of CLAVES) if (c !== clave) expect(base[c]).toEqual(parseMD(TEXTOS[c]));
  return { via, orig, directo, f, antes, despues };
}

const set = (...n: number[]) => new Set(n);
/** Quita referencias colgantes en `depende` (la vista deja las suyas; el proyecto las limpia) */
const sinColgantes = (d: Documento): Documento => {
  const ids = new Set(d.actividades.map(a => a.id));
  return { ...d, actividades: d.actividades.map(a => ({ ...a, depende: a.depende.filter(x => ids.has(x)) })) };
};
const sobreAct = (d: Documento, id: number, fn: (a: Actividad) => Actividad): Documento => ({ ...d, actividades: d.actividades.map(a => (a.id === id ? fn(a) : a)) });

describe('restringir', () => {
  it('deja sólo un proyecto con ids fusionados y coherente', () => {
    const f = fusionDe(docs());
    const r = restringir(f, 'beta');
    const orig = docs().beta;
    expect(r.actividades).toHaveLength(orig.actividades.length);
    expect(r.actividades.every(a => f.origen.get(a.id)!.clave === 'beta')).toBe(true);
    expect(r.actividades.every(a => a.negocio.startsWith('Beta'))).toBe(true);
    const ids = new Set(r.actividades.map(a => a.id));
    expect(r.actividades.every(a => a.depende.every(x => ids.has(x)))).toBe(true);
    expect(r.notas.every(n => ids.has(n.act))).toBe(true);
    expect(r.notas).toHaveLength(orig.notas.length);
    expect(r.imagenes).toHaveLength(1);
    expect(r.hitos.map(h => f.origenHito.get(h.id)!.clave)).toEqual(['beta']);
    expect(r.hitos).toHaveLength(orig.hitos.length);
    expect(r.coloresEtq).toBe(f.doc.coloresEtq);
    // ids repetidos entre proyectos: el 1 de Alfa y el 1 de Beta son distintos
    expect(restringir(f, 'alfa').actividades[0].id).not.toBe(r.actividades[0].id);
  });
  it('un hito de Alfa con depende a otro hito de Alfa conserva el vínculo', () => {
    const f = fusionDe(docs());
    const r = restringir(f, 'alfa');
    const h2 = r.hitos.find(h => h.nombre === 'Cierre')!, h1 = r.hitos.find(h => h.nombre === 'Entrega')!;
    expect(h2.depende).toEqual([h1.id]);
  });
});

describe('proyectosAfectados / hayCambios', () => {
  it('claves únicas de los proyectos', () => {
    const f = fusionDe(docs());
    expect(proyectosAfectados(f, [1, 2]).sort()).toEqual(['alfa']);
    expect(proyectosAfectados(f, [1, 5, 9999]).sort()).toEqual(['alfa', 'beta']);
    expect(proyectosAfectados(f, [])).toEqual([]);
  });
  it('hayCambios detecta y no se confunde con copias iguales', () => {
    const f = fusionDe(docs()), a = restringir(f, 'alfa');
    expect(hayCambios(a, a)).toBe(false);
    expect(hayCambios(a, { ...a, actividades: a.actividades.map(x => ({ ...x })) })).toBe(false);
    expect(hayCambios(a, loteEstado(a, set(a.actividades[0].id), 'Backlog'))).toBe(true);
    expect(hayCambios(a, agregarNota(a, a.actividades[0].id, 'Z', 'hey', AHORA))).toBe(true);
    expect(hayCambios(a, conColorEtiqueta(a, 'q', 'rojo'))).toBe(true);
  });
});

describe.each(['alfa', 'beta', 'gamma'])('misma operación que sobre el proyecto %s', clave => {
  const ids = (c: Ctx) => set(c.id(1), c.id(3));
  it('loteEstado (incluye Terminado y volver a Backlog)', () => {
    comparar(clave, (d, c) => loteEstado(d, ids(c), 'Terminado', AHORA));
    comparar(clave, (d, c) => loteEstado(d, set(c.id(1), c.id(2)), 'Backlog', AHORA));
  });
  it('conEstado en una actividad', () => {
    comparar(clave, (d, c) => sobreAct(d, c.id(2), a => conEstado(a, 'Terminado', '2026-10-03', AHORA)));
  });
  it('loteFechas (mover, ini, fin, quitar)', () => {
    comparar(clave, (d, c) => loteFechas(d, ids(c), { op: 'mover', dias: 7 }));
    comparar(clave, (d, c) => loteFechas(d, ids(c), { op: 'ini', fecha: '2026-12-31' }));
    comparar(clave, (d, c) => loteFechas(d, ids(c), { op: 'fin', fecha: '2026-01-01' }));
    comparar(clave, (d, c) => loteFechas(d, ids(c), { op: 'quitar' }));
  });
  it('lotePrioridad, loteTamano y loteResponsable', () => {
    comparar(clave, (d, c) => lotePrioridad(d, ids(c), 'Baja'));
    comparar(clave, (d, c) => lotePrioridad(d, ids(c), ''));
    comparar(clave, (d, c) => loteTamano(d, ids(c), 'XL'));
    comparar(clave, (d, c) => loteResponsable(d, ids(c), 'Zoe'));
    comparar(clave, (d, c) => loteResponsable(d, ids(c), ''));
  });
  it('loteNegocio dentro del proyecto (y a "sin negocio")', () => {
    comparar(clave, (d, c) => loteNegocio(d, ids(c), c.neg('Nuevo')));
    comparar(clave, (d, c) => loteNegocio(d, ids(c), c.neg('')));
  });
  it('loteNegocio hacia OTRO proyecto se ignora: no mueve la actividad', () => {
    const base = docs(), f = fusionDe(base), antes = restringir(f, clave), otro = clave === 'alfa' ? 'Beta' : 'Alfa';
    const despues = loteNegocio(antes, set(antes.actividades[0].id, antes.actividades[2].id), `${otro} › Web`);
    expect(aplicarCambioFusion(f, clave, antes, despues, base[clave])).toBe(base[clave]);
  });
  it('loteEliminar quita actividades, notas, imágenes y referencias', () => {
    const r = comparar(clave, (d, c) => loteEliminar(d, set(c.id(1), c.id(2))), d => ({ ...sinColgantes(d), imagenes: [] }));
    expect(r.via.actividades.every(a => ![1, 2].includes(a.id))).toBe(true);
    expect(r.via.notas.every(n => ![1, 2].includes(n.act))).toBe(true);
    expect(r.via.imagenes.every(n => ![1, 2].includes(n.act))).toBe(true);
    expect(r.via.actividades.every(a => !a.depende.includes(1) && !a.depende.includes(2))).toBe(true);
  });
  it('conSubtareas (poner y vaciar)', () => {
    comparar(clave, (d, c) => sobreAct(d, c.id(2), a => conSubtareas(a, [{ t: 'uno', ok: false }, { t: 'dos', ok: true }])));
    comparar(clave, (d, c) => sobreAct(d, c.id(1), a => conSubtareas(a, [])));
  });
  it('agregarNota y quitarNota', () => {
    comparar(clave, (d, c) => agregarNota(d, c.id(2), 'Zoe', 'una nota nueva', AHORA));
    comparar(clave, (d, c) => agregarNota(agregarNota(d, c.id(1), 'Zoe', 'a', AHORA), c.id(1), 'Zoe', 'b', new Date(AHORA.getTime() + 1000)));
    comparar(clave, (d, c) => quitarNota(d, d.notas.find(n => n.act === c.id(2)) ?? d.notas[0] ?? { act: -1, fecha: '', autor: '', texto: '' }));
  });
  it('ponerEtiqueta y colores', () => {
    comparar(clave, (d, c) => ponerEtiqueta(d, [c.id(1), c.id(2)], 'nueva', true));
    comparar(clave, (d, c) => ponerEtiqueta(d, [c.id(1), c.id(2)], 'x', false));
    comparar(clave, (d, c) => ponerEtiqueta(d, [c.id(2)], 'análisis', true));
    // los colores de etiqueta viajan al proyecto
    comparar(clave, d => conColorEtiqueta(d, 'nueva', 'azul'));
  });
});

describe.each(['alfa', 'beta'])('hitos en %s', clave => {
  it('moverHito cambia la fecha y anota el historial', () => {
    const r = comparar(clave, (d, c) => moverHito(d, c.hito(1), '2026-10-15', 'Zoe', AHORA));
    expect(r.via.hitos.find(h => h.id === 1)!.fecha).toBe('2026-10-15');
    expect(r.via.hitos.find(h => h.id === 1)!.cambios).toHaveLength(1);
    expect(r.via.bitacora.at(-1)!.detalle).toContain('Entrega');
  });
  it('guardarHito existente (nombre, negocios y actividades)', () => {
    comparar(clave, (d, c) => {
      const h = d.hitos.find(x => x.id === c.hito(1))!;
      const r = guardarHito(d, { ...h, nombre: 'Entrega final', negocios: [c.neg('Web')], descripcion: 'x' }, 'Zoe', set(c.id(1), c.id(3)), AHORA);
      return 'doc' in r ? r.doc : d;
    });
  });
  it('guardarHito nuevo con actividades y dependencia de otro hito', () => {
    const r = comparar(clave, (d, c) => {
      const res = guardarHito(d, { nombre: 'Nuevo hito', fecha: '2026-11-01', negocios: [c.neg('Web')], cumplido: '', descripcion: '', depende: [c.hito(1)] }, 'Zoe', set(c.id(1)), AHORA);
      return 'doc' in res ? res.doc : d;
    }, d => ({ ...d, bitacora: d.bitacora }));
    const nuevo = r.via.hitos.find(h => h.nombre === 'Nuevo hito')!;
    expect(nuevo.negocios).toEqual(['Web']);
    expect(nuevo.depende).toEqual([1]);
    expect(r.via.actividades.find(a => a.id === 1)!.hito).toBe(nuevo.id);
  });
  it('borrarHito suelta sus actividades y las dependencias', () => {
    const r = comparar(clave, (d, c) => borrarHito(d, c.hito(1), 'Zoe', AHORA));
    expect(r.via.hitos.some(h => h.id === 1)).toBe(false);
    expect(r.via.actividades.every(a => a.hito === undefined)).toBe(true);
  });
});

describe('ids repetidos entre proyectos', () => {
  it('un cambio sobre varios proyectos a la vez toca cada uno con sus ids', () => {
    const base = docs(), f = fusionDe(base);
    const ids = new Set([...f.origen].filter(([, v]) => v.id === 2).map(([k]) => k));
    expect(ids.size).toBe(3);
    const despues = loteEstado(f.doc, ids, 'Terminado', AHORA);
    expect(proyectosAfectados(f, ids).sort()).toEqual(['alfa', 'beta', 'gamma']);
    for (const c of CLAVES) {
      const antes = restringir(f, c);
      const r = aplicarCambioFusion(f, c, antes, restringir({ ...f, doc: despues }, c), base[c]);
      expect(r).toEqual(loteEstado(base[c], set(2), 'Terminado', AHORA));
      expect(r.actividades.filter(a => a.id !== 2).map(a => a.estado)).toEqual(base[c].actividades.filter(a => a.id !== 2).map(a => a.estado));
    }
  });
  it('sólo se escribe en el proyecto cuya actividad cambió', () => {
    const base = docs(), f = fusionDe(base);
    const idBeta1 = [...f.origen].find(([, v]) => v.clave === 'beta' && v.id === 1)![0];
    const despues = lotePrioridad(f.doc, set(idBeta1), 'Baja');
    for (const c of CLAVES) {
      const antes = restringir(f, c), r = aplicarCambioFusion(f, c, antes, restringir({ ...f, doc: despues }, c), base[c]);
      if (c === 'beta') expect(r).not.toBe(base[c]); else expect(r).toBe(base[c]);
    }
  });
});

describe('actividades nuevas', () => {
  it('se agregan con el siguiente id libre, con dependencias entre sí, hito, notas y subtareas', () => {
    const base = docs(), f = fusionDe(base), clave = 'alfa';
    const antes = restringir(f, clave), orig = base[clave];
    const id1 = antes.actividades[0].id, hito1 = antes.hitos[0].id;
    const sig = Math.max(...f.doc.actividades.map(a => a.id)) + 1;
    const n1: Actividad = { id: sig, negocio: 'Alfa › Web', actividad: 'N1', tamano: 'S', prioridad: 'Alta', etiquetas: ['q'], depende: [id1], repite: '', responsable: 'Zoe', inicio: '', fin: '2026-11-01', estado: 'Backlog', terminada: '', hito: hito1, subtareas: [{ t: 's', ok: false }] };
    const n2: Actividad = { ...n1, id: sig + 1, actividad: 'N2', negocio: 'Alfa', depende: [sig], etiquetas: [], hito: undefined, subtareas: undefined };
    delete n2.hito; delete n2.subtareas;
    let despues: Documento = { ...antes, actividades: [...antes.actividades, n1, n2] };
    despues = agregarNota(despues, sig, 'Zoe', 'nota de nueva', AHORA);
    const r = aplicarCambioFusionDetalle(f, clave, antes, despues, orig);
    const idN1 = Math.max(...orig.actividades.map(a => a.id)) + 1;
    expect([...r.nuevas]).toEqual([[sig, idN1], [sig + 1, idN1 + 1]]);
    const a1 = r.doc.actividades.find(a => a.id === idN1)!, a2 = r.doc.actividades.find(a => a.id === idN1 + 1)!;
    expect(a1).toMatchObject({ actividad: 'N1', negocio: 'Web', depende: [1], hito: 1, etiquetas: ['q'], subtareas: [{ t: 's', ok: false }] });
    expect(a2).toMatchObject({ actividad: 'N2', negocio: '', depende: [idN1] });
    expect(a2.hito).toBeUndefined();
    expect(r.doc.notas.at(-1)).toMatchObject({ act: idN1, texto: 'nota de nueva' });
    expect(r.doc.actividades).toHaveLength(orig.actividades.length + 2);
  });
  it('el id nuevo no choca con el que otro creó mientras tanto', () => {
    const base = docs(), f = fusionDe(base), clave = 'beta';
    const antes = restringir(f, clave), orig = base[clave];
    const sig = Math.max(...f.doc.actividades.map(a => a.id)) + 1;
    const nueva: Actividad = { ...antes.actividades[0], id: sig, actividad: 'mía', depende: [], etiquetas: [] };
    delete nueva.hito;
    const fresco: Documento = { ...orig, actividades: [...orig.actividades, { ...orig.actividades[0], id: 5, actividad: 'de otro', depende: [], etiquetas: [] }] };
    const r = aplicarCambioFusion(f, clave, antes, { ...antes, actividades: [...antes.actividades, nueva] }, fresco);
    expect(r.actividades.map(a => [a.id, a.actividad]).slice(-2)).toEqual([[5, 'de otro'], [6, 'mía']]);
  });
  it('una nueva con negocio de otro proyecto no se crea (no se mueve entre proyectos); sin prefijo conocido se toma como del proyecto', () => {
    const f = fusionDe(docs()), antes = restringir(f, 'alfa');
    const nueva: Actividad = { ...antes.actividades[0], id: 999, actividad: 'x', negocio: 'Beta › Web', depende: [], etiquetas: [] };
    const base = docs().alfa;
    const r = aplicarCambioFusion(f, 'alfa', antes, { ...antes, actividades: [...antes.actividades, nueva] }, base);
    expect(r.actividades.length).toBe(base.actividades.length);
    const propia: Actividad = { ...nueva, negocio: 'Soporte' };
    expect(aplicarCambioFusion(f, 'alfa', antes, { ...antes, actividades: [...antes.actividades, propia] }, base).actividades.at(-1)!.negocio).toBe('Soporte');
  });
});

describe('cambios concurrentes y casos límite', () => {
  it('conserva lo que otro cambió en el archivo y no pisa campos ajenos', () => {
    const base = docs(), f = fusionDe(base), clave = 'alfa';
    const antes = restringir(f, clave);
    const id2 = antes.actividades.find(a => a.actividad === 'Dos')!.id;
    const despues = lotePrioridad(antes, set(id2), 'Alta');
    // mientras tanto otro: cambió el responsable de la misma actividad, borró la 4, creó la 9 y agregó una nota
    let fresco = sobreAct(base[clave], 2, a => ({ ...a, responsable: 'Otro', estado: 'Terminado', terminada: '2026-10-01' }));
    fresco = { ...fresco, actividades: [...fresco.actividades.filter(a => a.id !== 4), { ...fresco.actividades[0], id: 9, actividad: 'ajena', depende: [], etiquetas: [] }] };
    fresco = agregarNota(fresco, 1, 'Otro', 'nota ajena', AHORA);
    const r = aplicarCambioFusion(f, clave, antes, despues, fresco);
    expect(r.actividades.find(a => a.id === 2)).toMatchObject({ prioridad: 'Alta', responsable: 'Otro', estado: 'Terminado' });
    expect(r.actividades.map(a => a.id)).toEqual([1, 2, 3, 9]);
    expect(r.notas.some(n => n.texto === 'nota ajena')).toBe(true);
  });
  it('dependencias y etiquetas se combinan por diferencia', () => {
    const base = docs(), f = fusionDe(base), clave = 'alfa';
    const antes = restringir(f, clave);
    const f4 = antes.actividades.find(a => a.actividad === 'Cuatro')!.id, f1 = antes.actividades[0].id;
    const despues = sobreAct(antes, f4, a => ({ ...a, depende: [...a.depende, f1], etiquetas: ['nueva'] }));
    const fresco = sobreAct(base[clave], 4, a => ({ ...a, depende: [...a.depende, 2], etiquetas: ['ajena'] }));
    const r = aplicarCambioFusion(f, clave, antes, despues, fresco);
    expect(r.actividades.find(a => a.id === 4)).toMatchObject({ depende: [3, 2, 1], etiquetas: ['ajena', 'nueva'] });
  });
  it('actividad borrada por otro: se ignora el cambio y devuelve la misma referencia', () => {
    const base = docs(), f = fusionDe(base), clave = 'alfa';
    const antes = restringir(f, clave), id4 = antes.actividades.find(a => a.actividad === 'Cuatro')!.id;
    const despues = agregarNota(lotePrioridad(antes, set(id4), 'Alta'), id4, 'Zoe', 'x', AHORA);
    const fresco = { ...base[clave], actividades: base[clave].actividades.filter(a => a.id !== 4) };
    expect(aplicarCambioFusion(f, clave, antes, despues, fresco)).toBe(fresco);
  });
  it('borrar algo que otro ya borró no lanza y no cambia', () => {
    const base = docs(), f = fusionDe(base), clave = 'beta';
    const antes = restringir(f, clave), id4 = antes.actividades[3].id;
    const despues = loteEliminar(antes, set(id4));
    const fresco = { ...base[clave], actividades: base[clave].actividades.filter(a => a.id !== 4) };
    expect(aplicarCambioFusion(f, clave, antes, despues, fresco)).toBe(fresco);
  });
  it('hito borrado por otro: se ignora', () => {
    const base = docs(), f = fusionDe(base), clave = 'beta';
    const antes = restringir(f, clave);
    const despues = moverHito(antes, antes.hitos[0].id, '2026-12-12', 'Zoe', AHORA);
    const fresco = { ...base[clave], hitos: [], actividades: base[clave].actividades.map(({ hito: _h, ...a }) => { void _h; return a; }) };
    const r = aplicarCambioFusion(f, clave, antes, despues, fresco);
    expect(r.hitos).toEqual([]);
    expect(r.bitacora.length).toBeGreaterThanOrEqual(0);
  });
  it('sin diferencias: misma referencia', () => {
    const base = docs(), f = fusionDe(base);
    for (const c of CLAVES) {
      const antes = restringir(f, c);
      expect(aplicarCambioFusion(f, c, antes, antes, base[c])).toBe(base[c]);
      expect(aplicarCambioFusion(f, c, antes, { ...antes, actividades: antes.actividades.map(a => ({ ...a })) }, base[c])).toBe(base[c]);
    }
  });
  it('un cambio que el proyecto ya tenía no genera escritura', () => {
    const base = docs(), f = fusionDe(base), clave = 'alfa';
    const antes = restringir(f, clave), despues = lotePrioridad(antes, set(antes.actividades[0].id), 'Baja');
    const fresco = sobreAct(base[clave], 1, a => ({ ...a, prioridad: 'Baja' }));
    expect(aplicarCambioFusion(f, clave, antes, despues, fresco)).toBe(fresco);
  });
  it('cambio de negocio con prefijo ajeno no mueve la actividad y no es un cambio', () => {
    const base = docs(), f = fusionDe(base), clave = 'alfa';
    const antes = restringir(f, clave), despues = loteNegocio(antes, set(antes.actividades[0].id), 'Beta › Web');
    expect(aplicarCambioFusion(f, clave, antes, despues, base[clave])).toBe(base[clave]);
  });
  it('el resultado se guarda y se relee sin pérdida', () => {
    const base = docs(), f = fusionDe(base), clave = 'beta';
    const antes = restringir(f, clave), despues = loteEstado(antes, set(antes.actividades[1].id), 'Terminado', AHORA);
    const r = aplicarCambioFusion(f, clave, antes, despues, base[clave]);
    expect(parseMD(toMDSimple(r)).actividades.find(a => a.id === 2)!.estado).toBe('Terminado');
  });
});

import { toMD } from '../src';
const toMDSimple = (d: Documento) => toMD(d);

describe('colores de negocios en el Portafolio', () => {
  it('se muestran con el prefijo del proyecto y al cambiarlos sólo se escribe ese proyecto, con el nombre real', async () => {
    const { conColorNegocio } = await import('../src');
    const docs = { alfa: parseMD(ALFA), beta: parseMD(BETA), gamma: parseMD(TEXTOS.gamma) } as Record<string, Documento>;
    docs.alfa = conColorNegocio(docs.alfa, 'Web', 'verde');
    const f = fusionDe(docs);
    expect(f.doc.coloresNeg).toEqual({ [`${NOMBRES.alfa} › Web`]: 'verde' });
    const antes = restringir(f, 'beta');
    expect(antes.coloresNeg ?? {}).toEqual({});
    const despues = conColorNegocio(antes, `${NOMBRES.beta} › Web`, 'rojo');
    expect(hayCambios(antes, despues)).toBe(true);
    const r = aplicarCambioFusion(f, 'beta', antes, despues, docs.beta);
    expect(r.coloresNeg).toEqual({ Web: 'rojo' });
    expect(aplicarCambioFusion(f, 'alfa', restringir(f, 'alfa'), restringir(f, 'alfa'), docs.alfa)).toBe(docs.alfa);
  });
});
