import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { crc32, crearZip, entradasZipReporte, fechaDos, leerZip, nombreArchivoSeguro, nombresUnicos, nombreZipValido } from '../src';

describe('crc32', () => {
  it('valores conocidos', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
    expect(crc32(new TextEncoder().encode('The quick brown fox jumps over the lazy dog'))).toBe(0x414fa339);
  });
});

describe('crearZip', () => {
  const f = new Date(2026, 10, 6, 13, 45, 30);
  it('estructura: cabeceras, directorio central, final, bandera UTF-8 y permisos', () => {
    const z = crearZip([{ nombre: 'a.md', datos: 'hola', fecha: f }, { nombre: 'ñandú/ü.html', datos: new Uint8Array([1, 2, 3]), fecha: f }]);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint16(6, true) & 0x0800).toBe(0x0800);   // UTF-8
    expect(v.getUint16(8, true)).toBe(0);                  // store
    const fin = z.length - 22;
    expect(v.getUint32(fin, true)).toBe(0x06054b50);
    expect(v.getUint16(fin + 10, true)).toBe(2);
    const ini = v.getUint32(fin + 16, true);
    expect(v.getUint32(ini, true)).toBe(0x02014b50);
    expect(v.getUint32(ini + 38, true) >>> 16).toBe(0o100644);
    const r = leerZip(z);
    expect(r.map(x => x.nombre)).toEqual(['a.md', 'ñandú/ü.html']);
    expect(new TextDecoder().decode(r[0]!.datos)).toBe('hola'); expect([...r[1]!.datos]).toEqual([1, 2, 3]);
    expect(r.every(x => x.utf8 && x.metodo === 0)).toBe(true);
    expect(r[0]!.crc).toBe(crc32(new TextEncoder().encode('hola')));
    expect(r[0]!.fecha).toEqual(fechaDos(f));
  });
  it('fecha MS-DOS', () => expect(fechaDos(new Date(2026, 10, 6, 13, 45, 30))).toEqual({ fecha: ((2026 - 1980) << 9) | (11 << 5) | 6, hora: (13 << 11) | (45 << 5) | 15 }));
  it('vacío y archivos vacíos son válidos', () => {
    expect(leerZip(crearZip([]))).toEqual([]);
    expect(leerZip(crearZip([{ nombre: 'v.md', datos: '' }]))[0]!.datos.length).toBe(0);
  });
  it('rechaza nombres peligrosos o repetidos (también sin distinguir mayúsculas)', () => {
    for (const n of ['', '/a.md', '../a.md', 'a/../b', 'a\\b', 'C:/x', 'a//b', './a', 'a\0b']) { expect(nombreZipValido(n)).toBe(false); expect(() => crearZip([{ nombre: n, datos: 'x' }])).toThrow(); }
    expect(() => crearZip([{ nombre: 'a.md', datos: 'x' }, { nombre: 'A.md', datos: 'y' }])).toThrow(/repetido/);
  });
  it('un CRC alterado se detecta al leer', () => {
    const z = crearZip([{ nombre: 'a.md', datos: 'hola mundo' }]); z[30 + 4] = z[30 + 4]! ^ 0xff;
    expect(() => leerZip(z)).toThrow(/CRC/);
  });
  it('lo valida el `unzip` del sistema (si existe) con acentos y contenido binario', () => {
    const d = mkdtempSync(path.join(tmpdir(), 'zip-'));
    try {
      const bin = new Uint8Array(70000).map((_, i) => (i * 7) & 255);
      writeFileSync(path.join(d, 'x.zip'), crearZip([{ nombre: 'reporte ñ.md', datos: '# Título con acentos: áéíóú ñ\n' }, { nombre: 'datos.bin', datos: bin }, { nombre: 'vacío.md', datos: '' }]));
      const t = spawnSync('unzip', ['-t', path.join(d, 'x.zip')], { encoding: 'utf8' });
      if (t.error) return;   // sin unzip en este equipo
      expect(t.status).toBe(0); expect(t.stdout).toContain('No errors detected');
      const x = spawnSync('unzip', ['-o', '-q', path.join(d, 'x.zip'), '-d', path.join(d, 'out')]);
      expect(x.status).toBe(0);
      expect(readFileSync(path.join(d, 'out', 'datos.bin')).equals(Buffer.from(bin))).toBe(true);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
});

describe('nombres de archivo', () => {
  it('seguros: sin acentos ni caracteres raros, sin reservados de Windows ni vacíos', () => {
    expect(nombreArchivoSeguro('Proyecto Ñandú / Fase 2: «Beta»')).toBe('proyecto-nandu-fase-2-beta');
    expect(nombreArchivoSeguro('   ')).toBe('archivo'); expect(nombreArchivoSeguro('…', 'proyecto')).toBe('proyecto');
    expect(nombreArchivoSeguro('CON')).toBe('con-1'); expect(nombreArchivoSeguro('com3')).toBe('com3-1');
    expect(nombreArchivoSeguro('x'.repeat(200)).length).toBe(60);
    expect(nombreArchivoSeguro('../../etc/passwd')).toBe('etc-passwd');
  });
  it('únicos sin distinguir mayúsculas', () => expect(nombresUnicos(['a', 'A', 'b', 'a'], ['b'])).toEqual(['a', 'A-2', 'b-2', 'a-3']));
});

describe('entradasZipReporte', () => {
  const arch = (t: string) => ({ titulo: t, md: `# ${t}\n`, html: `<h1>${t}</h1>` });
  it('resumen global, un .md y un .html por proyecto e índice; nombres fijos y sin choques', () => {
    const e = entradasZipReporte(arch('Mi portafolio'), [arch('Alfa'), arch('Beta Ñ'), arch('alfa'), arch('Índice')], 'Índice');
    expect(e.map(x => x.nombre)).toEqual(['resumen-global.md', 'resumen-global.html', '01-alfa.md', '01-alfa.html', '02-beta-n.md', '02-beta-n.html', '03-alfa.md', '03-alfa.html', '04-indice.md', '04-indice.html', 'indice.md']);
    const z = leerZip(crearZip(e)), idx = new TextDecoder().decode(z.find(x => x.nombre === 'indice.md')!.datos);
    expect(idx).toContain('[.html](01-alfa.html)'); expect(idx.startsWith('# Índice')).toBe(true);
    expect(new Set(e.map(x => x.nombre.toLowerCase())).size).toBe(e.length);
  });
  it('nombres iguales con otro idioma o título: dependen sólo del nombre del proyecto', () => {
    const a = entradasZipReporte(arch('X'), [arch('Alfa')], 'Índice').map(x => x.nombre), b = entradasZipReporte({ ...arch('Y'), md: 'other' }, [{ ...arch('Alfa'), md: 'x' }], 'Index').map(x => x.nombre);
    expect(a).toEqual(b);
  });
});
