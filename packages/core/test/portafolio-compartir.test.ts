import { describe, expect, it } from 'vitest';
import { exportarPortafolio, leerPortafolioCompartido, nombreArchivoPortafolio, nombreMdProyecto, nombrePortafolioUnico, renombrarOrigenColores, MAX_BYTES_PORTAFOLIO } from '../src';

const local = {
  nombre: 'Proyectos 2026',
  origenes: [{ id: 'o1', tipo: 'carpeta' as const, nombre: 'Equipo' }, { id: 'o2', tipo: 'archivo' as const, nombre: 'gamma.md' }],
  colores: { 'o1/alfa.md': 3, 'o1/beta.md': 5, o2: 7, 'otro/x.md': 1 },
};
const valido = () => JSON.parse(exportarPortafolio(local, { o1: '/Users/ana/Equipo' }));

describe('exportar portafolio', () => {
  it('lleva sólo lo portable: sin ids locales, colores por nombre de archivo y la pista sólo si se da', () => {
    const j = valido();
    expect(j.formato).toBe('mdexa-portafolio'); expect(j.version).toBe(1); expect(j.nombre).toBe('Proyectos 2026');
    expect(j.origenes).toEqual([
      { tipo: 'carpeta', nombre: 'Equipo', pista: '/Users/ana/Equipo', colores: { 'alfa.md': 3, 'beta.md': 5 } },
      { tipo: 'archivo', nombre: 'gamma.md', colores: { 'gamma.md': 7 } },
    ]);
    expect(JSON.stringify(j)).not.toMatch(/"o1"|"o2"|otro/);
    expect(JSON.parse(exportarPortafolio(local)).origenes[0].pista).toBeUndefined();
  });
  it('el nombre del archivo es seguro y no depende del idioma', () => {
    expect(nombreArchivoPortafolio('Ñandú: Proyectos/2026')).toBe('nandu-proyectos-2026.mdexa-portafolio.json');
    expect(nombreArchivoPortafolio('***')).toBe('portafolio.mdexa-portafolio.json');
    expect(nombreMdProyecto('Mi Proyecto Ñ')).toBe('mi-proyecto-n.md');
  });
});

describe('importar portafolio (validación estricta)', () => {
  it('ida y vuelta', () => {
    const r = leerPortafolioCompartido(exportarPortafolio(local, { o1: '/Users/ana/Equipo' }));
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.portafolio.nombre).toBe('Proyectos 2026'); expect(r.portafolio.origenes).toHaveLength(2); expect(r.portafolio.origenes[1]!.colores).toEqual({ 'gamma.md': 7 }); }
  });
  const err = (t: string) => { const r = leerPortafolioCompartido(t); expect(r.ok).toBe(false); return r.ok ? '' : r.error; };
  const con = (f: (j: any) => void) => { const j = valido(); f(j); return JSON.stringify(j); };
  it('rechaza lo que no es un portafolio', () => {
    expect(err('')).toMatch(/vacío/);
    expect(err('no json')).toMatch(/JSON/);
    expect(err('[]')).toMatch(/marca/);
    expect(err(con(j => { j.formato = 'otro'; }))).toMatch(/marca/);
    expect(err('x'.repeat(MAX_BYTES_PORTAFOLIO + 1))).toMatch(/grande/);
  });
  it('versión: falta, inválida o más nueva', () => {
    expect(err(con(j => { delete j.version; }))).toMatch(/versión/);
    expect(err(con(j => { j.version = 1.5; }))).toMatch(/versión/);
    expect(err(con(j => { j.version = 99; }))).toMatch(/más nueva/);
  });
  it('nombre y orígenes', () => {
    expect(err(con(j => { j.nombre = ''; }))).toMatch(/nombre/);
    expect(err(con(j => { j.nombre = 'x'.repeat(121); }))).toMatch(/nombre/);
    expect(err(con(j => { j.origenes = 'x'; }))).toMatch(/orígenes/);
    expect(err(con(j => { j.origenes = Array.from({ length: 201 }, () => ({ tipo: 'carpeta', nombre: 'a' })); }))).toMatch(/demasiados/);
    expect(err(con(j => { j.origenes[0].tipo = 'url'; }))).toMatch(/tipo/);
    expect(err(con(j => { j.origenes[0].nombre = '../x'; }))).toMatch(/nombre/);
    expect(err(con(j => { j.origenes[0].nombre = 'a\\b'; }))).toMatch(/nombre/);
    expect(err(con(j => { j.origenes[1].nombre = 'gamma.txt'; }))).toMatch(/\.md/);
    expect(err(con(j => { j.origenes[0].pista = 5; }))).toMatch(/ruta/);
    expect(err(con(j => { j.origenes[0].pista = 'a\0b'; }))).toMatch(/ruta/);
    expect(err(con(j => { j.origenes[0].pista = 'x'.repeat(1025); }))).toMatch(/ruta/);
  });
  it('colores: sólo índices de la paleta y nombres .md simples', () => {
    expect(err(con(j => { j.origenes[0].colores['alfa.md'] = 10; }))).toMatch(/colores/);
    expect(err(con(j => { j.origenes[0].colores['alfa.md'] = '3'; }))).toMatch(/colores/);
    expect(err(con(j => { j.origenes[0].colores = { '../x.md': 1 }; }))).toMatch(/colores/);
    expect(err(con(j => { j.origenes[0].colores = { 'x.txt': 1 }; }))).toMatch(/colores/);
  });
  it('claves peligrosas, aunque estén anidadas', () => {
    const t = valido(); const s = JSON.stringify(t).replace('"tipo":"carpeta"', '"tipo":"carpeta","__proto__":{"x":1}');
    expect(err(s.replace(/^\{/, '{'))).toMatch(/claves/);
    expect(err('{"formato":"mdexa-portafolio","version":1,"nombre":"a","origenes":[],"constructor":{}}')).toMatch(/claves/);
  });
  it('ignora claves desconocidas y repetidos, y devuelve datos nuevos', () => {
    const r = leerPortafolioCompartido(con(j => { j.extra = { a: 1 }; j.origenes.push({ ...j.origenes[0] }); j.origenes[0].raro = 1; }));
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.portafolio.origenes).toHaveLength(2); expect(JSON.stringify(r.portafolio)).not.toMatch(/raro|extra/); }
  });
});

describe('ayudas', () => {
  it('nombre único sin distinguir mayúsculas', () => {
    expect(nombrePortafolioUnico('A', ['b'])).toBe('A');
    expect(nombrePortafolioUnico('A', ['a'])).toBe('A (2)');
    expect(nombrePortafolioUnico('A', ['a', 'A (2)'])).toBe('A (3)');
  });
  it('al reconectar un origen cambia la clave de sus colores', () => {
    expect(renombrarOrigenColores({ v: 1, 'v/x.md': 2, w: 3 }, 'v', 'n')).toEqual({ n: 1, 'n/x.md': 2, w: 3 });
    expect(renombrarOrigenColores(undefined, 'v', 'n')).toBeUndefined();
  });
});
