import { describe, expect, it } from 'vitest';
import { coloresEfectivos, fusionarDefinicion, huellaTexto, leerDefinicion, leerPortafolioCompartido, nombreArchivoDefinicion, repartirPorCarpeta, rutaRelativaValida, serializarDefinicion, unirRuta, esArchivoMDexa, type DefinicionPortafolio } from '../src';

const def = (o: Partial<DefinicionPortafolio> = {}): DefinicionPortafolio => ({ nombre: 'Equipo', revision: 1, origenes: [{ tipo: 'carpeta', nombre: 'a', ruta: 'a' }, { tipo: 'archivo', nombre: 'x.md', ruta: 'b/x.md' }], ...o });
const texto = (j: unknown) => JSON.stringify(j);
const base = (origenes: unknown, extra: object = {}) => texto({ formato: 'mdexa-portafolio', version: 1, nombre: 'P', origenes, ...extra });

describe('rutas relativas', () => {
  it('acepta sólo rutas relativas simples', () => {
    for (const ok of ['a', 'a/b', 'a/b/c.md', '.', 'Mi carpeta/ñandú.md']) expect(rutaRelativaValida(ok), ok).toBe(true);
    for (const mal of ['', '/a', '../a', 'a/../b', 'a/..', './a', 'a//b', 'a/', 'C:\\x', 'c:/x', '\\\\red\\x', 'a\\b', 'a\0b', ' ', 'a/ /b', 'x'.repeat(2000), ...Array(1).fill(Array(20).fill('d').join('/'))]) expect(rutaRelativaValida(mal), JSON.stringify(mal)).toBe(false);
    expect(rutaRelativaValida(7)).toBe(false); expect(rutaRelativaValida(null)).toBe(false);
  });
  it('unirRuta rechaza segmentos con ..', () => { expect(unirRuta(['a', 'b'])).toBe('a/b'); expect(unirRuta([])).toBe('.'); expect(unirRuta(['..', 'x'])).toBeNull(); });
  it('el nombre del archivo de definición es seguro y no es un .md', () => {
    expect(nombreArchivoDefinicion('Mi portafolio / 2026')).toBe('mi-portafolio-2026.mdexa-portafolio.json');
    expect(/\.md$/i.test(nombreArchivoDefinicion('x'))).toBe(false);
    expect(esArchivoMDexa(serializarDefinicion(def()))).toBe(false);   // las carpetas nunca lo tratan como proyecto
  });
});

describe('serializar y leer la definición', () => {
  it('ida y vuelta, sin rutas absolutas ni datos personales', () => {
    const d = def({ origenes: [{ tipo: 'carpeta', nombre: 'a', ruta: 'a', colores: { 'p.md': 3, 'q.md': 99 } }] });
    const t = serializarDefinicion(d, new Date('2026-12-04T10:00:00Z'));
    expect(t).not.toMatch(/\/Users|C:\\|home\/|usuario|pista/i);
    const r = leerDefinicion(t); expect(r.ok).toBe(true);
    if (r.ok) { expect(r.definicion.origenes[0]).toEqual({ tipo: 'carpeta', nombre: 'a', ruta: 'a', colores: { 'p.md': 3 } }); expect(r.definicion.revision).toBe(1); }
  });
  it('sigue siendo un archivo de exportar/importar válido (compatibilidad hacia atrás, versión 1)', () => {
    const t = serializarDefinicion(def());
    expect(JSON.parse(t).version).toBe(1);
    const r = leerPortafolioCompartido(t); expect(r.ok).toBe(true);
  });
  it('rechaza lo mal formado con un mensaje claro', () => {
    const errores: [string, string][] = [
      ['', 'vacío'], ['{no', 'JSON'], [texto([]), 'marca'], [base([], { version: 9 }), 'versión más nueva'], [base([], { version: 0 }), 'versión válida'],
      [base([{ tipo: 'archivo', nombre: 'x.md' }]), 'ruta relativa'], [base([{ tipo: 'archivo', nombre: 'x.md', ruta: '../x.md' }]), 'no es relativa'],
      [base([{ tipo: 'archivo', nombre: 'x.md', ruta: '/etc/x.md' }]), 'no es relativa'], [base([{ tipo: 'carpeta', nombre: 'c', ruta: 'C:\\x' }]), 'no es relativa'],
      [base([{ tipo: 'archivo', nombre: 'x.txt', ruta: 'x.txt' }]), '.md'], [base([{ tipo: 'archivo', nombre: 'x.md', ruta: '.' }]), '.md'], [base([{ tipo: 'otro', ruta: 'a' }]), 'tipo'],
      [base([{ tipo: 'carpeta', ruta: 'a', colores: { 'x.md': 99 } }]), 'colores'], [base('x'), 'lista de orígenes'], [base([], { nombre: '' }), 'nombre'],
      ['{"formato":"mdexa-portafolio","version":1,"nombre":"P","origenes":[],"__proto__":{"x":1}}', 'claves no permitidas'], ['x'.repeat(300_000), 'grande'],
    ];
    for (const [t, frag] of errores) { const r = leerDefinicion(t); expect(r.ok, t.slice(0, 40)).toBe(false); if (!r.ok) expect(r.error.toLowerCase(), t.slice(0, 40)).toContain(frag.toLowerCase()); }
  });
  it('ignora una pista de ruta absoluta de un exportar viejo y quita duplicados', () => {
    const r = leerDefinicion(base([{ tipo: 'carpeta', nombre: 'a', ruta: 'a', pista: '/Users/x/a' }, { tipo: 'carpeta', nombre: 'a', ruta: 'a' }]));
    expect(r.ok).toBe(true); if (r.ok) { expect(r.definicion.origenes).toHaveLength(1); expect(JSON.stringify(r.definicion)).not.toContain('/Users'); }
  });
  it('un origen sin carpeta propia usa `.` para la carpeta de la definición', () => {
    const r = leerDefinicion(base([{ tipo: 'carpeta', ruta: '.', nombre: 'Compartida' }])); expect(r.ok).toBe(true);
  });
});

describe('fusión de tres vías (control de concurrencia optimista)', () => {
  const A = { tipo: 'carpeta', nombre: 'a', ruta: 'a' } as const, B = { tipo: 'archivo', nombre: 'x.md', ruta: 'b/x.md' } as const, C = { tipo: 'carpeta', nombre: 'c', ruta: 'c' } as const, D = { tipo: 'carpeta', nombre: 'd', ruta: 'd' } as const;
  const claves = (d: DefinicionPortafolio) => d.origenes.map(o => o.ruta);
  it('dos altas simultáneas se unen', () => {
    const b = def({ origenes: [A, B] });
    const r = fusionarDefinicion(b, def({ origenes: [A, B, C], revision: 2 }), def({ origenes: [A, B, D] }));
    expect(claves(r.definicion)).toEqual(['a', 'b/x.md', 'c', 'd']); expect(r.conflictos).toEqual([]); expect(r.definicion.revision).toBe(3);
  });
  it('una baja explícita mía se respeta aunque el archivo haya cambiado; una baja ajena también', () => {
    const b = def({ origenes: [A, B, C] });
    expect(claves(fusionarDefinicion(b, def({ origenes: [A, B, C, D] }), def({ origenes: [A, C] })).definicion)).toEqual(['a', 'c', 'd']);
    expect(claves(fusionarDefinicion(b, def({ origenes: [A, C] }), def({ origenes: [A, B, C] })).definicion)).toEqual(['a', 'c']);   // otra persona quitó b; no la reviven mis datos viejos
  });
  it('sin cambios míos, gana lo del archivo; el orden del archivo manda', () => {
    const b = def({ origenes: [A, B] });
    expect(claves(fusionarDefinicion(b, def({ origenes: [B, A] }), b).definicion)).toEqual(['b/x.md', 'a']);
  });
  it('nombre: el cambio de una sola persona pasa; dos cambios distintos son conflicto y se conserva el del archivo', () => {
    const b = def({ nombre: 'N' });
    expect(fusionarDefinicion(b, def({ nombre: 'N' }), def({ nombre: 'Mío' })).definicion.nombre).toBe('Mío');
    expect(fusionarDefinicion(b, def({ nombre: 'Suyo' }), def({ nombre: 'N' })).definicion.nombre).toBe('Suyo');
    const r = fusionarDefinicion(b, def({ nombre: 'Suyo' }), def({ nombre: 'Mío' }));
    expect(r.definicion.nombre).toBe('Suyo'); expect(r.conflictos).toHaveLength(1); expect(r.conflictos[0]).toContain('Suyo');
  });
  it('colores del equipo: cambios en archivos distintos se unen; el mismo color cambiado distinto es conflicto', () => {
    const b = def({ origenes: [{ ...A, colores: { 'p.md': 1 } }] });
    const suyo = def({ origenes: [{ ...A, colores: { 'p.md': 1, 'q.md': 4 } }] }), mio = def({ origenes: [{ ...A, colores: { 'p.md': 2 } }] });
    const r = fusionarDefinicion(b, suyo, mio);
    expect(r.conflictos).toHaveLength(1);   // ambos tocaron los colores de la misma carpeta de forma distinta: gana el archivo
    expect(r.definicion.origenes[0]!.colores).toEqual({ 'p.md': 1, 'q.md': 4 });
    const sinChoque = fusionarDefinicion(b, def({ origenes: [{ ...A, colores: { 'p.md': 1 } }] }), mio);
    expect(sinChoque.definicion.origenes[0]!.colores).toEqual({ 'p.md': 2 }); expect(sinChoque.conflictos).toEqual([]);
  });
  it('sin base (primera vez) une todo', () => { expect(claves(fusionarDefinicion(null, def({ origenes: [A] }), def({ origenes: [B] })).definicion)).toEqual(['a', 'b/x.md']); });
});

describe('piezas', () => {
  it('colores: el propio tapa al del equipo', () => { expect(coloresEfectivos({ a: 1, b: 2, c: 99 }, { b: 5 })).toEqual({ a: 1, b: 5 }); expect(coloresEfectivos()).toEqual({}); });
  it('huella: cambia con el texto y es estable', () => { expect(huellaTexto('abc')).toBe(huellaTexto('abc')); expect(huellaTexto('abc')).not.toBe(huellaTexto('abd')); });
  it('reparte lo que cae dentro de la carpeta y lo que queda fuera', () => {
    const r = repartirPorCarpeta([{ nombre: 'a' }, { nombre: 'b' }, { nombre: 'c' }], ['a', null, '../c']);
    expect(r.dentro.map(x => x.origen.nombre)).toEqual(['a']); expect(r.fuera.map(x => x.nombre)).toEqual(['b', 'c']);
  });
});
