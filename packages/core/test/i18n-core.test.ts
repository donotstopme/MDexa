import { afterEach, describe, expect, it } from 'vitest';
import { aplicarSoltar, descRepite, fijarIdiomaCore, guardarAviso, infoHito, plazoMeta, problemaEnlace, type Actividad, type Documento } from '../src';

const act = (o: Partial<Actividad>): Actividad => ({ id: 1, negocio: 'A', actividad: 'x', tamano: '', prioridad: '', responsable: '', inicio: '', fin: '', estado: 'Backlog', terminada: '', etiquetas: [], depende: [], subtareas: [], repite: '', ...o } as Actividad);

describe('mensajes del core en inglés', () => {
  afterEach(() => fijarIdiomaCore('es'));

  it('en español por defecto', () => {
    expect(descRepite(act({ fin: '2026-11-02', repite: 'semana' }))).toBe('Cada lunes');
    expect(plazoMeta('2026-01-01', '2026-01-31', '2026-01-30')).toBe('queda 1 día');
  });

  it('descRepite, plazoMeta y problemaEnlace', () => {
    fijarIdiomaCore('en');
    expect(descRepite(act({ fin: '2026-11-02', repite: 'semana' }))).toBe('Every Monday');
    expect(descRepite(act({ repite: 'mes' }))).toBe('Every month');
    expect(plazoMeta('2026-01-01', '2026-01-31', '2026-01-31')).toBe('ends today');
    expect(problemaEnlace([act({ id: 1 })], 1, 1)).not.toBe('Elige otra actividad');
  });

  it('rechazo de aplicarSoltar e infoHito', () => {
    fijarIdiomaCore('en');
    const hito = { id: 1, nombre: 'H', fecha: '2026-12-31', descripcion: '', negocios: ['B'], depende: [], cumplido: '' } as unknown as Documento['hitos'][number];
    const r = aplicarSoltar(act({ negocio: 'A' }), 'Backlog', 'hito:1', 'hito', new Date(), [hito]);
    expect(r.rechazo).toBe('The milestone “H” belongs to B');
    const i = infoHito({ actividades: [], hitos: [hito] }, hito, '2026-12-30');
    expect(i.estado).toBe('En tiempo');
    expect(i.detalle).toBe('1 day left');
  });

  it('error de guardarAviso', () => {
    fijarIdiomaCore('en');
    const d = { avisos: [], bitacora: [] } as unknown as Documento;
    expect('error' in guardarAviso(d, { categoria: '', texto: 'x', desde: '', hasta: '' }, 'u')).toBe(true);
  });
});
