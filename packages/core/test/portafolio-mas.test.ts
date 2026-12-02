import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  alternarFavsFusion, armarBloques, aplicarSoltar, calcularNovedades, claveFavoritas, combinarNovedades, copiarAOtroProyecto, dependenciaCruzada, favsFusionadas,
  exportarCsvPortafolio, generarICS, generarICSPortafolio, filtrarBitacora, foto, fusionar, parseMD, proyectoDeNegocio, quitarMovidas, textoDependenciaCruzada, toMD, aplicarCambioFusion, restringir, type Documento,
} from '../src';

const leer = (n: string) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const B = `# B

- Proyecto: Beta
- Meta inicio: 2026-09-01
- Meta fin: 2026-11-30
- Versión de MDexa: 18 (v1.34.1)

| ID | Negocio | Actividad | Tamaño | Prioridad | Responsable | Inicio | Fin | Estado | Terminada | Etiquetas | Depende de | Repite | Hito |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Web | Uno | M | Alta | Ana | 2026-09-01 | 2026-09-10 | Terminado | 2026-09-09 | x |  |  | H1 |
| 2 |  | Dos | S | Media | Luis | 2026-09-11 | 2026-09-20 | En progreso |  |  | #1 |  |  |
| 3 | Web | Tres |  |  |  |  | 2026-10-01 | Planeado |  |  | #2 |  |  |

## Hitos

- H1 | 2026-09-30 | Entrega | Web | | Primera

## Notas

- #2 | 2026-09-12 | Ana | hola

## Etiquetas

- x | rojo

## Bitácora

- 2026-09-02T10:00:00.000Z | Ana | #1 | creó | Web · Uno
- 2026-09-03T10:00:00.000Z | Luis | #9 | eliminó | Web · Borrada
- 2026-09-04T10:00:00.000Z | Luis | #- | meta | Meta inicio: 2026-08-01 → 2026-09-01

## Avisos

- A1 | General | | | Ana | 2026-09-01 10:00 | pendiente | Ojo
`;
const a = parseMD(leer('proyecto.md')), b = parseMD(B);
const f = () => fusionar([{ clave: 'a', nombre: 'Alfa', doc: a }, { clave: 'b', nombre: 'Beta', doc: b }]);

describe('bitácoras y avisos fusionados', () => {
  it('junta las bitácoras ordenadas, con proyecto y ids fusionados', () => {
    const x = f(), bit = x.doc.bitacora;
    expect(bit.length).toBe(a.bitacora.length + b.bitacora.length);
    expect([...bit].map(e => e.fecha)).toEqual([...bit].map(e => e.fecha).sort());
    expect(new Set(bit.map(e => e.proyecto))).toEqual(new Set(['Alfa', 'Beta']));
    const uno = bit.find(e => e.proyecto === 'Beta' && e.detalle === 'Web · Uno')!;
    expect(x.origen.get(uno.act!)).toEqual({ clave: 'b', id: 1 });
  });
  it('una actividad ya borrada conserva su nombre y lleva el proyecto en su negocio', () => {
    const x = f(), e = x.doc.bitacora.find(y => y.accion === 'eliminó' && y.proyecto === 'Beta')!;
    expect(e.act! < 0).toBe(true);
    expect(e.detalle).toBe('Beta › Web · Borrada');
    expect(filtrarBitacora(x.doc, { texto: 'borrada', autor: '', periodo: 0, act: null })).toHaveLength(1);
  });
  it('las entradas de meta quedan con act null y su proyecto', () => {
    const e = f().doc.bitacora.find(y => y.accion === 'meta' && y.proyecto === 'Beta')!;
    expect(e.act).toBeNull();
  });
  it('los avisos reciben ids únicos con mapa de origen y el id se conserva al refusionar', () => {
    const x = f();
    expect(new Set(x.doc.avisos.map(y => y.id)).size).toBe(x.doc.avisos.length);
    const k = [...x.origenAviso].find(([, v]) => v.clave === 'b')![0];
    expect(x.origenAviso.get(k)).toEqual({ clave: 'b', id: 1 });
    expect(x.doc.avisos.find(y => y.id === k)!.texto).toBe('Ojo');
    const y = fusionar([{ clave: 'b', nombre: 'Beta', doc: b }, { clave: 'a', nombre: 'Alfa', doc: a }], x);
    expect([...y.origenAviso].find(([, v]) => v.clave === 'b')![0]).toBe(k);
  });
  it('el nombre del proyecto no puede contener el separador', () => {
    const x = fusionar([{ clave: 'b', nombre: 'A › B', doc: b }]);
    expect(proyectoDeNegocio(x.doc.actividades[0].negocio)).toBe('A - B');
  });
  it('editar sobre el fusionado con bitácora completa sigue repartiendo sólo lo nuevo', () => {
    const x = f(), antes = restringir(x, 'b');
    const despues: Documento = { ...antes, bitacora: [...antes.bitacora, { fecha: '2026-12-01T00:00:00.000Z', autor: 'Yo', act: antes.actividades[0].id, accion: 'cambió', campos: [], detalle: 'x' }] };
    const r = aplicarCambioFusion(x, 'b', antes, despues, b);
    expect(r.bitacora.length).toBe(b.bitacora.length + 1);
  });
});

describe('agrupar por proyecto', () => {
  it('arma un bloque por proyecto', () => {
    const x = f(), bl = armarBloques(x.doc.actividades, 'proyecto', x.doc.actividades);
    expect(bl.map(z => z.titulo)).toEqual(['Alfa', 'Beta']);
    expect(bl[1].items.length).toBe(b.actividades.length);
    expect(bl[0].info?.icono).toBe('portafolio');
  });
  it('soltar en otro carril de proyecto se rechaza con un mensaje, soltar en el suyo no', () => {
    const x = f(), act = x.doc.actividades.find(z => z.negocio.startsWith('Beta'))!;
    const r = aplicarSoltar(act, 'Planeado', 'proyecto:Alfa', 'proyecto');
    expect(r.rechazo).toMatch(/Mover a proyecto/);
    expect(aplicarSoltar(act, 'Planeado', 'proyecto:Beta', 'proyecto').rechazo).toBeUndefined();
  });
});

describe('favoritas por proyecto', () => {
  it('se guardan por proyecto y id original, no por id fusionado', () => {
    const x = f(), idB2 = [...x.origen].find(([, v]) => v.clave === 'b' && v.id === 2)![0], idA = [...x.origen].find(([, v]) => v.clave === 'a')![0];
    const r = alternarFavsFusion(x, new Map(), [idB2, idA]);
    expect([...r.get('b')!]).toEqual([2]);
    expect(r.get('a')!.size).toBe(1);
    expect(favsFusionadas(x, r)).toEqual(new Set([idB2, idA]));
  });
  it('siguen siendo las mismas aunque cambien los ids fusionados (otro orden de proyectos)', () => {
    const x = f(), idB2 = [...x.origen].find(([, v]) => v.clave === 'b' && v.id === 2)![0];
    const guardado = alternarFavsFusion(x, new Map(), [idB2]);
    const y = fusionar([{ clave: 'b', nombre: 'Beta', doc: b }, { clave: 'a', nombre: 'Alfa', doc: a }]);
    const fav = [...favsFusionadas(y, guardado)];
    expect(fav).toHaveLength(1);
    expect(y.origen.get(fav[0])).toEqual({ clave: 'b', id: 2 });
  });
  it('si todas ya son favoritas las quita, y la clave coincide con la de la vista normal', () => {
    const x = f(), ids = [...x.origen].filter(([, v]) => v.clave === 'b').map(([k]) => k);
    const uno = alternarFavsFusion(x, new Map(), ids);
    expect(uno.get('b')!.size).toBe(b.actividades.length);
    expect(alternarFavsFusion(x, uno, ids).get('b')!.size).toBe(0);
    expect(claveFavoritas('beta.md', 'Beta')).toBe('mdexa.favoritas|beta.md|Beta');
  });
});

describe('dependencias entre proyectos', () => {
  it('se detectan y hay un mensaje claro', () => {
    const x = f(), a1 = [...x.origen].find(([, v]) => v.clave === 'a')![0], b1 = [...x.origen].find(([, v]) => v.clave === 'b')![0], b2 = [...x.origen].find(([, v]) => v.clave === 'b' && v.id === 2)![0];
    expect(dependenciaCruzada(x, a1, b1)).toBe(true);
    expect(dependenciaCruzada(x, b1, b2)).toBe(false);
    expect(textoDependenciaCruzada()).toBe('Las dependencias sólo pueden ser dentro de un mismo proyecto');
  });
  it('aunque llegara una dependencia cruzada, no se escribe en ningún .md', () => {
    const x = f(), a1 = [...x.origen].find(([, v]) => v.clave === 'a')![0], b1 = [...x.origen].find(([, v]) => v.clave === 'b')![0];
    const antes = restringir(x, 'b');
    const despues: Documento = { ...antes, actividades: antes.actividades.map(z => (z.id === b1 ? { ...z, depende: [...z.depende, a1] } : z)) };
    const r = aplicarCambioFusion(x, 'b', antes, despues, b);
    expect(toMD(r)).toBe(toMD(b));
  });
});

describe('novedades combinadas', () => {
  it('cada proyecto contra su propia visita, con ids y negocios fusionados', () => {
    const x = f(), vb = foto(b.actividades, b.hitos);
    const b2: Documento = { ...b, actividades: b.actividades.map(z => (z.id === 2 ? { ...z, estado: 'Terminado' as const, terminada: '2026-10-01' } : z)), notas: [...b.notas, { act: 3, fecha: '2026-10-02', autor: 'Luis', texto: 'hola @Ana' }] };
    const x2 = fusionar([{ clave: 'a', nombre: 'Alfa', doc: a }, { clave: 'b', nombre: 'Beta', doc: b2 }], x);
    const nb = calcularNovedades(b2, vb, new Set(), 'Ana', new Set(['1|x']));
    const r = combinarNovedades([{ clave: 'b', nov: nb, vistoFecha: '2026-09-30T00:00:00Z' }], x2);
    expect(r.nov.cambios).toHaveLength(1);
    expect(r.nov.cambios[0].a.negocio).toBe('Beta');
    expect(x2.origen.get(r.nov.cambios[0].a.id)).toEqual({ clave: 'b', id: 2 });
    expect(r.nov.notas[0].act).toBe([...x2.origen].find(([, v]) => v.id === 3 && v.clave === 'b')![0]);
    expect(r.nov.total).toBe(nb.total);
    expect(r.vistoPorClave.get('b')).toBe('2026-09-30T00:00:00Z');
  });
  it('las eliminadas llevan un id negativo con su proyecto de origen', () => {
    const x = f(), vb = foto(b.actividades, b.hitos), b2: Documento = { ...b, actividades: b.actividades.filter(z => z.id !== 3) };
    const x2 = fusionar([{ clave: 'a', nombre: 'Alfa', doc: a }, { clave: 'b', nombre: 'Beta', doc: b2 }], x);
    const r = combinarNovedades([{ clave: 'b', nov: calcularNovedades(b2, vb, new Set(), 'Ana'), vistoFecha: '' }], x2);
    expect(r.nov.borradas).toHaveLength(1);
    const id = r.nov.borradas[0].id as number;
    expect(id < 0).toBe(true);
    expect(r.borradas.get(id)).toEqual({ clave: 'b', id: 3 });
    expect(r.nov.borradas[0].negocio).toBe('Beta › Web');
  });
});

describe('mover actividades a otro proyecto', () => {
  const ahora = new Date('2026-12-02T10:00:00Z');
  it('da de alta en el destino con id nuevo, sin dependencias ni hito, con sus notas y etiquetas', () => {
    const r = copiarAOtroProyecto(b, a, [1, 2], 'Beta', 'Yo', ahora);
    expect(r.movidas.map(m => m.de)).toEqual([1, 2]);
    const maxA = Math.max(...a.actividades.map(z => z.id));
    expect(r.movidas[0].a).toBeGreaterThan(maxA);
    const n1 = r.doc.actividades.find(z => z.id === r.movidas[0].a)!, n2 = r.doc.actividades.find(z => z.id === r.movidas[1].a)!;
    expect(n1.negocio).toBe('Web'); expect(n1.hito).toBeUndefined(); expect(n1.etiquetas).toEqual(['x']);
    expect(n2.depende).toEqual([]);
    expect(r.sinDependencias).toBe(1); expect(r.sinHito).toBe(1);
    expect(r.doc.notas.some(z => z.act === n2.id && z.texto === 'hola')).toBe(true);
    expect(r.doc.coloresEtq['x']).toBe('rojo');
    expect(r.doc.bitacora.at(-1)).toMatchObject({ accion: 'movió', act: null, autor: 'Yo' });
    expect(a.actividades.length).toBe(r.doc.actividades.length - 2);   // el original no se tocó
    expect(parseMD(toMD(r.doc)).actividades.length).toBe(r.doc.actividades.length);
  });
  it('quitar del origen borra las actividades, sus notas, las dependencias que apuntaban a ellas y deja nota', () => {
    const r = copiarAOtroProyecto(b, a, [1], 'Beta', 'Yo', ahora);
    const o = quitarMovidas(b, r.movidas, 'Alfa', 'Yo', ahora);
    expect(o.actividades.map(z => z.id)).toEqual([2, 3]);
    expect(o.actividades.find(z => z.id === 2)!.depende).toEqual([]);
    expect(o.bitacora.at(-1)).toMatchObject({ accion: 'movió', detalle: expect.stringContaining('Alfa') });
    expect(quitarMovidas(b, [], 'Alfa', 'Yo')).toBe(b);
  });
  it('una con imágenes no se mueve', () => {
    const conImg: Documento = { ...b, imagenes: [{ act: 1, fecha: '', autor: 'x', nombre: 'n', archivo: 'n.png' }] };
    const r = copiarAOtroProyecto(conImg, a, [1, 3], 'Beta', 'Yo', ahora);
    expect(r.rechazadas.map(z => z.id)).toEqual([1]);
    expect(r.movidas.map(m => m.de)).toEqual([3]);
  });
});

describe('exportar el conjunto', () => {
  const docs = new Map([['a', a], ['b', b]]);
  it('CSV: columna Proyecto, ids y negocios originales (cada bloque se puede reimportar a su proyecto)', () => {
    const x = f(), csv = exportarCsvPortafolio(x, docs, x.doc.actividades, false, '2026-12-02');
    const filas = csv.replace(/^﻿/, '').split('\r\n').filter(Boolean);
    expect(filas[0]).toMatch(/^"Proyecto",ID,Negocio,Actividad/);
    expect(filas.length).toBe(1 + a.actividades.length + b.actividades.length);
    expect(filas.filter(l => l.startsWith('"Beta",')).length).toBe(b.actividades.length);
    expect(filas.find(l => l.startsWith('"Beta",2,'))).toContain('Dos');
    expect(csv).not.toContain('Beta ›');
    // sólo los visibles
    const soloB = exportarCsvPortafolio(x, docs, x.doc.actividades.filter(z => z.negocio.startsWith('Beta')), false, '2026-12-02').split('\r\n').filter(Boolean);
    expect(soloB.length).toBe(1 + b.actividades.length);
  });
  it('.ics: un calendario con los eventos de cada proyecto y los mismos UID que su propio .ics', () => {
    const x = f(), conFin = x.doc.actividades.filter(z => z.fin);
    const ics = generarICSPortafolio(x, docs, conFin, x.doc.hitos, true, 'Mi portafolio', new Date('2026-12-02T10:00:00Z'));
    expect(ics.match(/BEGIN:VCALENDAR/g)).toHaveLength(1); expect(ics.match(/END:VCALENDAR/g)).toHaveLength(1);
    expect(ics).toContain('X-WR-CALNAME:Mi portafolio');
    const propio = generarICS(b, b.actividades.filter(z => z.fin), true, 'Beta', new Date('2026-12-02T10:00:00Z'), b.hitos);
    for (const uid of propio.match(/UID:[^\r\n]+/g)!) expect(ics).toContain(uid);
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(conFin.length + x.doc.hitos.length);
  });
});
