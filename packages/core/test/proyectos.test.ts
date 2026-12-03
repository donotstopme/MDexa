import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  N_COLORES_PROYECTO, PALETA_PROYECTOS, aplicarSoltar, agruparPorProyecto, ordenDeBloques, armarBloques, asignarColores, bloquesProyectos, bloquesSemanales, colorProyecto, contraste, cssPaletaProyectos, fusionar, generarICSPortafolio,
  colorValido, coloresDeFusion, elegidosPorNombre, sinColoresDeOrigen, hashNombre, negocioSinProyecto, parseMD, proyectoDe, reporteMd, analizarReporte, textoSemanal, datosSemana, type Documento,
} from '../src';

const md = (proy: string, filas: string) => `# ${proy}

- Proyecto: ${proy}
- Meta inicio: 2026-09-01
- Meta fin: 2026-11-30
- Versión de MDexa: 18 (v1.34.1)

| ID | Negocio | Actividad | Tamaño | Prioridad | Responsable | Inicio | Fin | Estado | Terminada | Etiquetas | Depende de | Repite | Hito |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
${filas}
`;
const A = parseMD(md('Alfa', `| 1 | Web | Uno | M | Alta | Ana | 2026-09-01 | 2026-09-10 | Terminado | 2026-09-09 |  |  |  |  |
| 2 | Web | Dos | S | Media | Luis | 2026-09-11 | 2026-09-20 | En progreso |  |  | #3 |  |  |
| 3 | Web | Tres |  |  |  |  | 2026-10-01 | Planeado |  |  |  |  |  |
| 4 | App | Cuatro |  |  |  |  | 2026-10-05 | Planeado |  |  |  |  |  |`));
const B = parseMD(md('Beta', `| 1 |  | Uno | M | Alta | Ana | 2026-09-01 | 2026-09-10 | En progreso |  |  |  |  |  |
| 2 |  | Dos | S | Media | Luis | 2026-09-11 | 2026-09-20 | Planeado |  |  |  |  |  |`));
const ent = (c: string, n: string, d: Documento) => ({ clave: c, nombre: n, doc: d });
const F = fusionar([ent('a', 'Alfa', A), ent('b', 'Beta', B)]);
const docs = new Map([['a', A], ['b', B]]);

describe('color de proyecto', () => {
  it('el hash es estable, sin distinguir mayúsculas ni acentos', () => {
    expect(hashNombre('Alfa')).toBe(hashNombre('alfa'));
    expect(hashNombre('Cañería')).toBe(hashNombre('canería'));
    expect(colorProyecto('Alfa')).toBe(colorProyecto('Alfa'));
    expect(colorProyecto('Alfa')).toBeGreaterThanOrEqual(0);
    expect(colorProyecto('Alfa')).toBeLessThan(N_COLORES_PROYECTO);
    expect(colorProyecto('Proyecto Atlas')).toBe(colorProyecto('Proyecto Atlas'));
  });
  it('nombres distintos reciben colores distintos mientras quepan en la paleta', () => {
    const nombres = Array.from({ length: N_COLORES_PROYECTO }, (_, i) => `Proyecto ${i}`);
    for (let n = 2; n <= N_COLORES_PROYECTO; n++) expect(new Set(asignarColores(nombres.slice(0, n)).values()).size).toBe(n);
    expect(asignarColores(['Alfa', 'Beta', 'Gamma']).get('Alfa')).not.toBe(asignarColores(['Alfa', 'Beta', 'Gamma']).get('Beta'));
  });
  it('no depende del orden en que se entregan; con más proyectos que colores se reutilizan', () => {
    expect([...asignarColores(['b', 'a', 'c'])].sort()).toEqual([...asignarColores(['c', 'b', 'a'])].sort());
    const muchos = Array.from({ length: 14 }, (_, i) => `P${i}`);
    expect(asignarColores(muchos).size).toBe(14);
  });
  it('el texto de la etiqueta tiene contraste suficiente en claro y en oscuro', () => {
    for (const p of PALETA_PROYECTOS) {
      expect(contraste(p.claro.fg, p.claro.bg), p.nombre).toBeGreaterThanOrEqual(4.5);
      expect(contraste(p.oscuro.fg, p.oscuro.bg), p.nombre).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('los colores de la paleta son todos distintos', () => {
    expect(new Set(PALETA_PROYECTOS.map(p => p.claro.pt)).size).toBe(N_COLORES_PROYECTO);
    expect(new Set(PALETA_PROYECTOS.map(p => p.oscuro.pt)).size).toBe(N_COLORES_PROYECTO);
  });
  it('proyecto y negocio de un negocio fusionado', () => {
    expect(proyectoDe('Alfa › Web')).toBe('Alfa');
    expect(proyectoDe('Web')).toBe('');
    expect(negocioSinProyecto('Alfa › Web')).toBe('Web');
    expect(negocioSinProyecto('Beta')).toBe('Beta');
    expect(F.doc.actividades.map(a => proyectoDe(a.negocio) || a.negocio)).toEqual(['Alfa', 'Alfa', 'Alfa', 'Alfa', 'Beta', 'Beta']);
  });
  it('agrupa los negocios por proyecto', () => {
    const g = agruparPorProyecto([{ negocio: 'Beta' }, { negocio: 'Alfa › Web' }, { negocio: 'Alfa › App' }]);
    expect(g.map(x => [x.proyecto, x.items.length])).toEqual([['Alfa', 2], ['Beta', 1]]);
  });
  it('genera la hoja de estilos con una regla por color', () => {
    const css = cssPaletaProyectos('claro');
    for (let i = 0; i < N_COLORES_PROYECTO; i++) expect(css).toContain(`.pfc${i}{`);
    expect(cssPaletaProyectos()).toContain('data-tema=oscuro');
  });
});

describe('agrupar por proyecto', () => {
  it('un bloque por proyecto y sus negocios como segundo nivel', () => {
    const b = armarBloques(F.doc.actividades, 'proyecto', F.doc.actividades);
    expect(b.map(x => [x.g, x.items.length])).toEqual([['proyecto:Alfa', 4], ['proyecto:Beta', 2]]);
    expect(b[0].sub!.map(s => [s.titulo, s.items.length])).toEqual([['App', 1], ['Web', 3]]);
    expect(b[1].sub).toBeUndefined();   // sin negocio propio no hay segundo nivel
  });
});

describe('orden de selección', () => {
  it('sigue el orden en que se ven las filas agrupadas, con los negocios dentro de cada proyecto', () => {
    const b = armarBloques(F.doc.actividades, 'proyecto', F.doc.actividades), o = ordenDeBloques(b);
    expect(o).toEqual(b.flatMap(x => (x.sub ?? [x]).flatMap(y => y.items.map(a => a.id))));
    expect(o.length).toBe(F.doc.actividades.length);
    expect(new Set(o).size).toBe(o.length);
  });
});

describe('soltar en el carril de otro proyecto', () => {
  it('se rechaza entero: ni cambia el estado ni nada', () => {
    const a = F.doc.actividades.find(x => x.negocio.startsWith('Alfa') && x.estado !== 'En progreso')!;
    const r = aplicarSoltar(a, 'En progreso', 'proyecto:Beta', 'proyecto');
    expect(r.rechazo).toContain('Mover a proyecto');
    expect(r.cambios).toEqual([]);
    expect(r.a).toBe(a);
    const ok = aplicarSoltar(a, 'En progreso', 'proyecto:Alfa', 'proyecto');
    expect(ok.rechazo).toBeUndefined(); expect(ok.cambios).toEqual(['En progreso']);
  });
});

describe('reportes del Portafolio', () => {
  const h = '2026-10-10';
  it('un bloque por proyecto con su propio análisis y color', () => {
    const bl = bloquesProyectos(F, docs, h);
    expect(bl.map(b => b.nombre)).toEqual(['Alfa', 'Beta']);
    expect(bl[0].resumen.avance).toMatchObject({ terminadas: 1, medibles: 4 });
    expect(bl[0].vencidas.map(a => a.actividad)).toEqual(['Dos', 'Tres', 'Cuatro']);
    expect(bl[0].bloqueadas.map(a => a.actividad)).toEqual(['Dos']);
    expect(bl[1].vencidas.length).toBe(2);
    expect(bl[0].color).not.toBe(bl[1].color);
    expect(bl[0].doc.meta.proyecto).toBe('Alfa');
    expect(bl[0].proximas[0].venc).toBe(true);
  });
  it('el .md del reporte trae el resumen global y luego un bloque por proyecto', () => {
    const x = analizarReporte(F.doc, h), md = reporteMd(F.doc, x, { nombreApp: 'MDexa', version: '1', proyectos: bloquesProyectos(F, docs, h) });
    expect(md).toContain('## Por proyecto');
    expect(md.indexOf('### Alfa')).toBeGreaterThan(md.indexOf('## Por proyecto'));
    expect(md.indexOf('### Beta')).toBeGreaterThan(md.indexOf('### Alfa'));
    expect(md.indexOf('## Por proyecto')).toBeGreaterThan(md.indexOf('Avance:'));
    expect(reporteMd(F.doc, x, { nombreApp: 'MDexa', version: '1' })).not.toContain('Por proyecto');
  });
  it('el semanal suma un bloque por proyecto (texto y HTML)', () => {
    const s = datosSemana(F.doc, 0, h), proyectos = bloquesSemanales(F, docs, 0, h);
    const o = { archivo: 'x', nombreApp: 'MDexa', hoy: h, proyectos };
    const txt = textoSemanal(F.doc, s, false, o).cuerpo, html = textoSemanal(F.doc, s, true, o).cuerpo;
    expect(txt).toContain('POR PROYECTO');
    expect(txt).toContain('Alfa — Avance 25%');
    expect(html).toContain('border-left:4px solid');
    expect(textoSemanal(F.doc, s, false, { archivo: 'x', nombreApp: 'MDexa', hoy: h }).cuerpo).not.toContain('POR PROYECTO');
  });
  it('el .ics lleva el proyecto como categoría', () => {
    const ics = generarICSPortafolio(F, docs, F.doc.actividades, [], false, 'Mi portafolio', new Date('2026-10-01T00:00:00Z'));
    expect(ics).toContain('CATEGORIES:Web,Alfa');
    expect(ics).toContain('CATEGORIES:Sin negocio,Beta');
    expect(ics).toContain('PRODID:-//MDexa//ES');
  });
});

describe('color de proyecto elegido por la persona', () => {
  const nombres = ['Alfa', 'Beta', 'Gamma', 'Delta', 'Épsilon'];
  it('lo elegido se respeta tal cual y los automáticos lo evitan (sin choques con 10 o menos)', () => {
    const auto = asignarColores(nombres), c = auto.get('Beta')!;
    const otro = (c + 3) % 10, elegido = new Map([['Alfa', otro]]);
    const r = asignarColores(nombres, elegido);
    expect(r.get('Alfa')).toBe(otro);
    const resto = nombres.filter(n => n !== 'Alfa').map(n => r.get(n)!);
    expect(resto).not.toContain(otro);                          // ningún automático usa el elegido
    expect(new Set([...r.values()]).size).toBe(nombres.length); // todos distintos
  });
  it('dos proyectos con el mismo color elegido lo conservan (es decisión de la persona)', () => {
    const r = asignarColores(nombres, new Map([['Alfa', 2], ['Beta', 2]]));
    expect(r.get('Alfa')).toBe(2); expect(r.get('Beta')).toBe(2);
    expect([...r].filter(([n]) => n !== 'Alfa' && n !== 'Beta').every(([, c]) => c !== 2)).toBe(true);
  });
  it('un índice fuera de la paleta se ignora y vuelve al automático', () => {
    expect(asignarColores(nombres, new Map([['Alfa', 99], ['Beta', -1], ['Gamma', 1.5]]))).toEqual(asignarColores(nombres));
    expect(colorValido(0)).toBe(true); expect(colorValido(9)).toBe(true); expect(colorValido(10)).toBe(false); expect(colorValido('3')).toBe(false);
  });
  it('sin elegidos todo queda como antes; nombres que ya no están en el portafolio no estorban', () => {
    expect(asignarColores(nombres, new Map())).toEqual(asignarColores(nombres));
    expect(asignarColores(nombres, new Map([['Zeta', 4]]))).toEqual(asignarColores(nombres));
  });
  it('el resultado no depende del orden de entrada con elegidos', () => {
    const e = new Map([['Gamma', 0]]);
    expect([...asignarColores([...nombres].reverse(), e)].sort()).toEqual([...asignarColores(nombres, e)].sort());
  });
  it('elegidosPorNombre traduce clave → nombre y descarta lo no válido', () => {
    const r = elegidosPorNombre([['a', 'Alfa'], ['b', 'Beta'], ['c', 'Gamma']], { a: 3, b: 77, z: 1 });
    expect([...r]).toEqual([['Alfa', 3]]);
    expect(elegidosPorNombre([['a', 'Alfa']], undefined).size).toBe(0);
  });
  it('quitar un origen limpia la elección de sus proyectos (archivo suelto o dentro de carpeta), sin tocar los demás', () => {
    const e = { o1: 1, 'o2/x.md': 2, 'o2/y.md': 3, o22: 4, 'o3/z.md': 5 };
    expect(sinColoresDeOrigen(e, 'o2')).toEqual({ o1: 1, o22: 4, 'o3/z.md': 5 });
    expect(sinColoresDeOrigen(e, 'o1')).toEqual({ 'o2/x.md': 2, 'o2/y.md': 3, o22: 4, 'o3/z.md': 5 });
    expect(sinColoresDeOrigen({ o1: 1 }, 'o1')).toBeUndefined();
    expect(sinColoresDeOrigen(undefined, 'o1')).toBeUndefined();
  });
  it('los reportes por proyecto usan el color elegido', () => {
    const f = F;
    const bl = bloquesProyectos(f, docs, '2026-11-06', 0, { b: 6 }), bs = bloquesSemanales(f, docs, 0, '2026-11-06', { b: 6 });
    expect(bl.find(b => b.clave === 'b')!.color).toBe(6); expect(bs.find(b => b.clave === 'b')!.color).toBe(6);
    expect(coloresDeFusion(f, { b: 6 }).get('Beta')).toBe(6);
  });
});
