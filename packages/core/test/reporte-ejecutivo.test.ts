import { describe, expect, it } from 'vitest';
import { textoRiesgo, documentoNuevo, entradasZipReporte, ejecutivoHtml, ejecutivoMd, reporteEjecutivo, semaforoProyecto, type Actividad, type Documento, type EntradaEjecutivo } from '../src';

const HOY = '2026-12-07';
const act = (p: Partial<Actividad>): Actividad => ({
  id: 1, negocio: 'Área', actividad: 'x', tamano: 'S', prioridad: '', etiquetas: [], depende: [], repite: '', responsable: 'Marta',
  inicio: '2026-12-01', fin: '2026-12-20', estado: 'Planeado', terminada: '', ...p,
});
const proyecto = (nombre: string, acts: Partial<Actividad>[], meta = { inicio: '2026-12-01', fin: '2026-12-31' }, hitos: Documento['hitos'] = []): Documento => {
  const d = documentoNuevo({ proyecto: nombre, ...meta });
  d.actividades = acts.map((a, i) => act({ id: i + 1, ...a })); d.hitos = hitos;
  return d;
};
const hito = (id: number, nombre: string, fecha: string, cumplido = ''): Documento['hitos'][number] => ({ id, nombre, fecha, negocios: [], cumplido, descripcion: '' });
const ent = (nombre: string, doc: Documento, extra: Partial<EntradaEjecutivo> = {}): EntradaEjecutivo => ({ ref: 'r-' + nombre, nombre, doc, ...extra });
const ok = (n: number, e: Partial<Actividad> = {}): Partial<Actividad>[] => Array.from({ length: n }, (_, i) => ({ estado: 'Terminado' as const, terminada: '2026-12-02', fin: '2026-12-02', ...e, id: i + 1 }));

describe('semáforo de un proyecto (regla documentada)', () => {
  it('verde: al día, sin vencidas ni bloqueadas ni hitos en problemas', () => {
    const s = semaforoProyecto(proyecto('A', [...ok(3), { id: 9, estado: 'Planeado', fin: '2026-12-25' }]), HOY);
    expect(s.semaforo).toBe('verde'); expect(s.motivos).toEqual([]);
  });
  it('rojo: ritmo atrasado, o un hito vencido aunque el ritmo esté bien', () => {
    expect(semaforoProyecto(proyecto('A', [{ estado: 'En progreso', fin: '2026-12-25' }, { estado: 'En progreso', fin: '2026-12-25' }], { inicio: '2026-11-01', fin: '2026-12-31' }), HOY).semaforo).toBe('rojo');
    const conHito = proyecto('A', [...ok(3), { id: 9, estado: 'Planeado', fin: '2026-12-25' }], undefined, [hito(1, 'Piloto', '2026-12-03')]);
    const s = semaforoProyecto(conHito, HOY);
    expect(s).toMatchObject({ semaforo: 'rojo', hitosVencidos: 1 });
  });
  it('ámbar: vencidas, bloqueadas o un hito en riesgo sin atraso grave', () => {
    expect(semaforoProyecto(proyecto('A', [...ok(3), { id: 9, estado: 'Planeado', fin: '2026-12-05' }]), HOY).semaforo).toBe('ambar');
    const bloq = proyecto('A', [...ok(3), { id: 8, estado: 'En progreso', fin: '2026-12-25' }, { id: 9, estado: 'Planeado', fin: '2026-12-25', depende: [8] }]);
    expect(semaforoProyecto(bloq, HOY)).toMatchObject({ semaforo: 'ambar', motivos: ['1 bloqueada'] });
  });
  it('es determinista: la fecha se inyecta', () => {
    const d = proyecto('A', [...ok(5), { id: 9, estado: 'Planeado', fin: '2026-12-05' }]);
    expect(semaforoProyecto(d, '2026-12-04').semaforo).toBe('verde');   // aún no vence
    expect(semaforoProyecto(d, '2026-12-10').semaforo).toBe('ambar');   // ya venció
    expect(semaforoProyecto(d, HOY)).toEqual(semaforoProyecto(d, HOY));
  });
});

describe('reporteEjecutivo', () => {
  const tres = [
    ent('Verde', proyecto('Verde', [...ok(4)])),
    ent('Rojo', proyecto('Rojo', [{ estado: 'En progreso', fin: '2026-12-05', responsable: '' }, { estado: 'En progreso', fin: '2026-12-25' }], { inicio: '2026-11-01', fin: '2026-12-31' }, [hito(1, 'Salida', '2026-12-03'), hito(2, 'Cierre', '2026-12-20')])),
    ent('Ambar', proyecto('Ambar', [...ok(3), { id: 9, estado: 'Planeado', fin: '2026-12-05' }])),
  ];
  it('ordena los más graves primero, calcula el global y lista los incluidos', () => {
    const r = reporteEjecutivo(tres, { titulo: 'Mi portafolio', hoy: HOY });
    expect(r.filas.map(f => f.semaforo)).toEqual(['rojo', 'ambar', 'verde']);
    expect(r.global.semaforo).toBe('rojo');
    expect(r.global.proyectos).toBe(3);
    expect(r.incluidos.sort()).toEqual(['Ambar', 'Rojo', 'Verde']);
    expect(r.omitidas).toBe(0);
  });
  it('hitos: los vencidos primero y los próximos 30 días con su proyecto; lo lejano y lo cumplido no entra', () => {
    const d = proyecto('Rojo', [{ estado: 'Planeado' }], undefined, [hito(1, 'Vencido', '2026-12-03'), hito(2, 'Pronto', '2026-12-20'), hito(3, 'Lejos', '2027-03-01'), hito(4, 'Hecho', '2026-12-10', '2026-12-09')]);
    const r = reporteEjecutivo([ent('Rojo', d)], { titulo: 'P', hoy: HOY });
    expect(r.hitos.map(h => [h.nombre, h.proyecto, h.estado])).toEqual([['Vencido', 'Rojo', 'Vencido'], ['Pronto', 'Rojo', 'En tiempo']]);
  });
  it('riesgos: las alertas de sobrecarga, sin responsable y bloqueadas (lo atrasado ya lo dice el semáforo)', () => {
    const r = reporteEjecutivo(tres, { titulo: 'P', hoy: HOY });
    expect(r.riesgos.map(a => a.tipo)).toContain('sinResponsable');
    expect(r.riesgos.every(a => ['sobrecarga', 'sinResponsable', 'bloqueadas'].includes(a.tipo))).toBe(true);
    const a = proyecto('A', [{ tamano: 'XL', inicio: HOY, fin: '2026-12-11' }]), b = proyecto('B', [{ tamano: 'L', inicio: HOY, fin: '2026-12-11' }]);
    const s = reporteEjecutivo([ent('A', a), ent('B', b)], { titulo: 'P', hoy: HOY });
    expect(s.riesgos.find(x => x.tipo === 'sobrecarga')).toMatchObject({ persona: 'Marta', total: 56 });
    expect(s.personas[0]).toMatchObject({ persona: 'Marta', pico: 56, saturada: true, proyectos: ['A', 'B'] });
  });
  it('con más de 8 proyectos resume el resto en «y N más» y nunca pierde la cuenta', () => {
    const doce = Array.from({ length: 12 }, (_, i) => ent('P' + String(i + 1).padStart(2, '0'), proyecto('P' + i, i < 2 ? [{ estado: 'En progreso', fin: '2026-12-05' }] : [...ok(2)])));
    const r = reporteEjecutivo(doce, { titulo: 'P', hoy: HOY });
    expect(r.visibles).toHaveLength(8); expect(r.omitidas).toBe(4); expect(r.filas).toHaveLength(12);
    expect(r.resumenOmitidas.rojo + r.resumenOmitidas.ambar + r.resumenOmitidas.verde).toBe(4);
    expect(r.global.proyectos).toBe(12);
    expect(ejecutivoMd(r, { nombreApp: 'MDexa', version: '1' })).toContain('y 4 más');
  });
  it('archivados: los que se entregan marcados se identifican; los excluidos sólo aparecen en el pie', () => {
    const r = reporteEjecutivo([...tres, ent('Viejo', proyecto('Viejo', ok(2)), { archivado: true })], { titulo: 'P', hoy: HOY, excluidos: ['Otro'] });
    expect(r.archivadosIncluidos).toEqual(['Viejo']); expect(r.excluidos).toEqual(['Otro']);
    const md = ejecutivoMd(r, { nombreApp: 'MDexa', version: '1' });
    expect(md).toContain('Viejo (archivado)'); expect(md).toContain('Otro');
  });
  it('sin proyectos: hoja válida con aviso, sin romper', () => {
    const r = reporteEjecutivo([], { titulo: 'P', hoy: HOY });
    expect(r.global).toMatchObject({ proyectos: 0, pct: 0, semaforo: 'verde' });
    expect(ejecutivoHtml(r, { nombreApp: 'MDexa', version: '1', idioma: 'es' })).toContain('No hay proyectos que incluir.');
  });
  it('el HTML escapa, lleva semáforo con texto y símbolo, y es una sola hoja accesible', () => {
    const r = reporteEjecutivo([ent('<b>X</b>', proyecto('<b>X</b>', [{ estado: 'En progreso', fin: '2026-12-05' }]))], { titulo: 'T & Co', hoy: HOY });
    const h = ejecutivoHtml(r, { nombreApp: 'MDexa', version: '1', idioma: 'es' });
    expect(h).not.toContain('<b>X</b>'); expect(h).toContain('&lt;b&gt;X&lt;/b&gt;'); expect(h).toContain('T &amp; Co');
    expect(h).toMatch(/class="sem (rojo|ambar)"><i aria-hidden="true">[▲◆]<\/i> (Rojo|Ámbar)/);
    expect(h).toContain('lang="es"'); expect(h).toContain('role="img"'); expect(h).toContain('@page');
  });
  it('mismo resultado con la misma fecha (puro)', () => {
    expect(reporteEjecutivo(tres, { titulo: 'P', hoy: HOY })).toEqual(reporteEjecutivo(tres, { titulo: 'P', hoy: HOY }));
  });
});

describe('el .zip por proyecto incluye la hoja ejecutiva', () => {
  it('añade reporte-ejecutivo.md y .html, los enlaza en el índice y su nombre queda reservado', () => {
    const a = { titulo: 'Global', md: 'g', html: '<g>' }, p = [{ titulo: 'reporte ejecutivo', md: 'p', html: '<p>' }];
    const sin = entradasZipReporte(a, p, 'Índice').map(e => e.nombre);
    expect(sin).not.toContain('reporte-ejecutivo.md');
    const con = entradasZipReporte(a, p, 'Índice', new Date('2026-12-07'), { titulo: 'Reporte ejecutivo', md: 'E', html: '<e>' });
    const nombres = con.map(e => e.nombre);
    expect(nombres).toEqual(expect.arrayContaining(['reporte-ejecutivo.md', 'reporte-ejecutivo.html', 'indice.md']));
    expect(nombres.filter(n => n.startsWith('reporte-ejecutivo'))).toHaveLength(2);   // el proyecto «reporte ejecutivo» no lo pisa
    expect(String(con.find(e => e.nombre === 'indice.md')!.datos)).toContain('(reporte-ejecutivo.html)');
    expect(con.find(e => e.nombre === 'reporte-ejecutivo.md')!.datos).toBe('E');
  });
});

describe('las listas largas no desbordan la hoja', () => {
  it('el desglose de una sobrecarga resume a partir del cuarto proyecto', () => {
    const t = textoRiesgo({ id: 'x', tipo: 'sobrecarga', gravedad: 'alta', n: 1, persona: 'Marta', semana: '2026-12-07', total: 90, capacidad: 40,
      desglose: ['A', 'B', 'C', 'D', 'E'].map(p => ({ proyecto: p, h: 18, n: 1 })) });
    expect(t).toContain('A 18 h + B 18 h + C 18 h + +2 más'); expect(t).not.toContain('D 18 h');
  });
});
