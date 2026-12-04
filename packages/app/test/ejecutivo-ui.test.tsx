import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { documentoNuevo, reporteEjecutivo, type Actividad, type Documento } from '@mdexa/core';
import { DialogoEjecutivo, htmlEjecutivo, mdEjecutivo } from '../src/componentes/DialogoEjecutivo';
import { DialogoReporte } from '../src/componentes/DialogoReporte';

const HOY = '2026-12-07';
const act = (p: Partial<Actividad>): Actividad => ({ id: 1, negocio: 'Área', actividad: 'x', tamano: 'S', prioridad: '', etiquetas: [], depende: [], repite: '', responsable: 'Marta', inicio: '2026-12-01', fin: '2026-12-20', estado: 'Planeado', terminada: '', ...p });
const doc = (n: string, acts: Partial<Actividad>[] = []): Documento => ({ ...documentoNuevo({ proyecto: n, inicio: '2026-12-01', fin: '2026-12-31' }), actividades: acts.map((a, i) => act({ id: i + 1, ...a })) });
const gen = (incluir: boolean) => reporteEjecutivo([{ ref: 'a', nombre: 'Alfa', doc: doc('Alfa', [{ estado: 'En progreso', fin: '2026-12-03' }]) }, ...(incluir ? [{ ref: 'v', nombre: 'Viejo', doc: doc('Viejo'), archivado: true }] : [])], { titulo: 'Mi portafolio', hoy: HOY, excluidos: incluir ? [] : ['Viejo'] });

describe('Reporte ejecutivo (UI)', () => {
  it('el diálogo muestra la hoja en un marco, los botones y la casilla de archivados sólo si hay', () => {
    const h = renderToStaticMarkup(<DialogoEjecutivo generar={gen} hayArchivados incluirInicial={false} nombre="Mi portafolio" onCerrar={() => {}} />);
    expect(h).toContain('id="dlgEjec"'); expect(h).toContain('<iframe'); expect(h).toContain('srcDoc=');
    expect(h).toContain('Incluir archivados'); expect(h).toContain('Imprimir / PDF'); expect(h).toContain('Descargar .html'); expect(h).toContain('Descargar .md');
    expect(renderToStaticMarkup(<DialogoEjecutivo generar={gen} hayArchivados={false} incluirInicial={false} nombre="P" onCerrar={() => {}} />)).not.toContain('Incluir archivados');
  });
  it('el HTML y el Markdown hablan en español, y el pie dice qué proyectos se incluyeron y cuáles no', () => {
    const r = gen(false), h = htmlEjecutivo(r), m = mdEjecutivo(r);
    expect(h).toContain('lang="es"'); expect(h).toContain('Reporte ejecutivo'); expect(h).toContain('Proyectos incluidos (1): Alfa'); expect(h).toContain('No incluidos por estar archivados (1): Viejo');
    expect(m).toContain('# Reporte ejecutivo · Mi portafolio'); expect(m).toContain('Semáforo');
    expect(htmlEjecutivo(gen(true))).toContain('Viejo (archivado)');
  });
  it('el Reporte del Portafolio ofrece el botón «Reporte ejecutivo» sólo si se lo pasan (la vista normal no cambia)', () => {
    const d = doc('Alfa');
    const con = renderToStaticMarkup(<DialogoReporte doc={d} usuario="Ana" archivo="x" onEjecutivo={() => {}} onSemanal={() => {}} onCerrar={() => {}} />);
    const sin = renderToStaticMarkup(<DialogoReporte doc={d} usuario="Ana" archivo="x" onSemanal={() => {}} onCerrar={() => {}} />);
    expect(con).toContain('Reporte ejecutivo'); expect(sin).not.toContain('Reporte ejecutivo');
  });
});
