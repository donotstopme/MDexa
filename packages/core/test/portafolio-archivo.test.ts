import { describe, expect, it } from 'vitest';
import { conArchivado, dividirArchivados, esArchivado, exportarPortafolio, leerPortafolioCompartido, renombrarOrigenArchivados, sinArchivadosDeOrigen } from '../src';

describe('archivar proyectos del portafolio', () => {
  it('archiva y desarchiva por ref sin tocar el resto; la lista vacía se omite', () => {
    const a = conArchivado(undefined, 'o1/a.md', true);
    expect(a).toEqual(['o1/a.md']);
    expect(conArchivado(a, 'o1/b.md', true)).toEqual(['o1/a.md', 'o1/b.md']);
    expect(conArchivado(conArchivado(a, 'o1/b.md', true), 'o1/a.md', false)).toEqual(['o1/b.md']);
    expect(conArchivado(a, 'o1/a.md', false)).toBeUndefined();
    expect(conArchivado(undefined, 'x', false)).toBeUndefined();
    expect(esArchivado(a, 'o1/a.md')).toBe(true);
    expect(esArchivado(undefined, 'o1/a.md')).toBe(false);   // datos antiguos sin el campo
  });
  it('divide visibles y archivados conservando el orden', () => {
    const ps = [{ ref: 'a' }, { ref: 'b' }, { ref: 'c' }];
    expect(dividirArchivados(ps, ['b'])).toEqual({ visibles: [{ ref: 'a' }, { ref: 'c' }], archivados: [{ ref: 'b' }] });
    expect(dividirArchivados(ps, undefined).archivados).toEqual([]);
  });
  it('al quitar un origen se olvida lo suyo (archivo suelto o carpeta) y no lo de otros', () => {
    expect(sinArchivadosDeOrigen(['o1', 'o1/a.md', 'o2/b.md', 'o10/c.md'], 'o1')).toEqual(['o2/b.md', 'o10/c.md']);
    expect(sinArchivadosDeOrigen(['o1/a.md'], 'o1')).toBeUndefined();
  });
  it('al reconectar un origen lo archivado lo sigue', () => {
    expect(renombrarOrigenArchivados(['imp-1', 'imp-2/a.md', 'o3'], 'imp-2', 'real')).toEqual(['imp-1', 'real/a.md', 'o3']);
    expect(renombrarOrigenArchivados(undefined, 'a', 'b')).toBeUndefined();
  });
  it('exporta e importa lo archivado por nombre de archivo (no por ids locales)', () => {
    const txt = exportarPortafolio({ nombre: 'P', origenes: [{ id: 'o1', tipo: 'carpeta', nombre: 'Equipo' }, { id: 'o2', tipo: 'archivo', nombre: 'suelto.md' }, { id: 'o3', tipo: 'archivo', nombre: 'otro.md' }], archivados: ['o1/alfa.md', 'o2'] }, {}, new Date('2026-12-07'));
    expect(txt).not.toContain('o1/');
    const r = leerPortafolioCompartido(txt);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.portafolio.origenes[0]).toMatchObject({ tipo: 'carpeta', archivados: ['alfa.md'] });
      expect(r.portafolio.origenes[1]).toMatchObject({ archivados: ['suelto.md'] });
      expect(r.portafolio.origenes[2]!.archivados).toBeUndefined();
    }
  });
  it('un portafolio exportado sin archivados (versión anterior) se sigue importando; los datos mal formados se rechazan', () => {
    const base = (arch: unknown) => JSON.stringify({ formato: 'mdexa-portafolio', version: 1, nombre: 'P', origenes: [{ tipo: 'carpeta', nombre: 'C', archivados: arch }] });
    expect(leerPortafolioCompartido(base(undefined)).ok).toBe(true);
    expect(leerPortafolioCompartido(base(['a.md'])).ok).toBe(true);
    expect(leerPortafolioCompartido(base('a.md')).ok).toBe(false);
    expect(leerPortafolioCompartido(base(['../a.md'])).ok).toBe(false);
    expect(leerPortafolioCompartido(base(['a.txt'])).ok).toBe(false);
    expect(leerPortafolioCompartido(base([7])).ok).toBe(false);
  });
});
