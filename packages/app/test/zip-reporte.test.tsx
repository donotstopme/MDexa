import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bloquesProyectos, bloquesSemanales, fusionar, leerZip, parseMD, type Documento } from '@mdexa/core';
import { zipReporte } from '../src/componentes/DialogoReporte';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const proy = (n: string): Documento => parseMD(demo.replaceAll('Lanzamiento Portal de Clientes', n));
const docs = new Map([['a', proy('Alfa')], ['b', proy('Beta Ñandú')], ['c', proy('Gamma')]]);
const F = fusionar([...docs].map(([clave, doc]) => ({ clave, nombre: doc.meta.proyecto, doc })));
const dec = (b: Uint8Array) => new TextDecoder().decode(b);

describe('.zip «Un archivo por proyecto» del reporte', () => {
  it('trae el resumen global, un .md y un .html por proyecto y el índice, sin choques de nombre', () => {
    const bl = bloquesProyectos(F, docs, '2026-11-06'), doc = { ...F.doc, meta: { ...F.doc.meta, proyecto: 'Mi portafolio' } };
    const z = leerZip(zipReporte(doc, 'Ana', 'Mi portafolio', bl));
    expect(z.map(x => x.nombre)).toEqual(['resumen-global.md', 'resumen-global.html', '01-alfa.md', '01-alfa.html', '02-beta-nandu.md', '02-beta-nandu.html', '03-gamma.md', '03-gamma.html', 'indice.md']);
    const t = (n: string) => dec(z.find(x => x.nombre === n)!.datos);
    expect(t('resumen-global.md')).toContain('Por proyecto');
    expect(t('01-alfa.md')).toContain('Alfa'); expect(t('01-alfa.md')).not.toContain('Gamma');
    expect(t('02-beta-nandu.html')).toContain('Beta Ñandú'); expect(t('02-beta-nandu.html')).toContain('border-top:6px solid');
    expect(t('01-alfa.html')).not.toContain('Beta Ñandú');
    expect(t('indice.md')).toContain('(02-beta-nandu.html)');
    expect(z.every(x => x.utf8)).toBe(true);
  });
  it('los bloques semanales por proyecto existen para el .zip del semanal', () => {
    expect(bloquesSemanales(F, docs, 0, '2026-11-06').map(b => b.nombre)).toEqual(['Alfa', 'Beta Ñandú', 'Gamma']);
  });
});
