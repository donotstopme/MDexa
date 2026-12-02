import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cargarRegistro, fechasModificacion, guardarRegistro, leerOrigen, leerRef, escribirRef, listarMd, publico, registrar, rutaDeRef, escrituraAtomica, guardarDato, leerDato, leerMarca, nombreSeguro, rutaImagenSegura, pareceArchivoMDexa } from '../src/archivos';
import { symlinkSync, lstatSync } from 'node:fs';

let dir = '';
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), 'mdexa-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('escrituraAtomica', () => {
  it('reemplaza el contenido y no deja archivos temporales', async () => {
    const f = path.join(dir, 'p.md'); writeFileSync(f, 'viejo');
    await escrituraAtomica(f, 'nuevo con acentos: ñ á é');
    expect(readFileSync(f, 'utf8')).toBe('nuevo con acentos: ñ á é');
    expect(readdirSync(dir)).toEqual(['p.md']);
  });
  it('crea el archivo si no existe', async () => {
    const f = path.join(dir, 'nuevo.md'); await escrituraAtomica(f, 'x'); expect(readFileSync(f, 'utf8')).toBe('x');
  });
  it('si la carpeta no existe falla sin dejar basura', async () => {
    await expect(escrituraAtomica(path.join(dir, 'no', 'p.md'), 'x')).rejects.toThrow();
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe('rutaImagenSegura', () => {
  const md = path.join(dir || tmpdir(), 'proyecto.md');
  it('acepta carpeta-imagenes/archivo y devuelve la ruta junto al .md', () => {
    expect(rutaImagenSegura(md, 'proyecto-imagenes/5-a.png')).toBe(path.join(path.dirname(md), 'proyecto-imagenes', '5-a.png'));
  });
  it.each(['../secreto.png', 'proyecto-imagenes/../x.png', 'proyecto-imagenes/sub/x.png', 'otra/x.png', '/etc/passwd', 'proyecto-imagenes/', '', 'proyecto-imagenes/..', 'proyecto-imagenes\\x.png', 'C:/x.png', 'proyecto-imagenes/a:b.png', 'proyecto-imagenes/x\0.png'])('rechaza %j', r => {
    expect(rutaImagenSegura(md, r)).toBeNull();
  });
});

describe('nombreSeguro', () => {
  it('quita los caracteres que algún sistema no admite', () => {
    expect(nombreSeguro('a/b\\c:d*e?.md')).toBe('a-b-c-d-e-.md'); expect(nombreSeguro('  ')).toBe('actividades.md'); expect(nombreSeguro('Proyecto Ñandú.md')).toBe('Proyecto Ñandú.md');
  });
});

describe('datos locales', () => {
  it('guarda y lee valores por clave, aunque la clave traiga / o :', async () => {
    const d = path.join(dir, 'datos');
    expect(await leerDato(d, 'respaldos|p/q:r.md')).toBeUndefined();
    await guardarDato(d, 'respaldos|p/q:r.md', [{ a: 1, texto: 'ñ' }]); await guardarDato(d, 'visto|x', { f: 'y' });
    expect(await leerDato(d, 'respaldos|p/q:r.md')).toEqual([{ a: 1, texto: 'ñ' }]); expect(await leerDato(d, 'visto|x')).toEqual({ f: 'y' });
    await guardarDato(d, 'visto|x', null); expect(await leerDato(d, 'visto|x')).toBeNull();
    expect(readdirSync(d).every(n => n.endsWith('.json'))).toBe(true);
  });
  it('un archivo dañado se trata como vacío', async () => {
    const d = path.join(dir, 'datos2'); await guardarDato(d, 'k', 1);
    writeFileSync(path.join(d, readdirSync(d)[0]), '{no es json');
    expect(await leerDato(d, 'k')).toBeUndefined();
  });
});

describe('personalización junto al .md', () => {
  it('lee mdexa-config.js y logo.png de la carpeta del archivo, si existen', async () => {
    const md = path.join(dir, 'p.md');
    expect(await leerMarca(md)).toEqual({ config: null, logo: null });
    expect(await leerMarca(null)).toEqual({ config: null, logo: null });
    writeFileSync(path.join(dir, 'mdexa-config.js'), "window.MDEXA_CONFIG = { nombre: 'X' };");
    writeFileSync(path.join(dir, 'logo.png'), Buffer.from([1, 2, 3]));
    expect(await leerMarca(md)).toEqual({ config: "window.MDEXA_CONFIG = { nombre: 'X' };", logo: 'data:image/png;base64,AQID' });
  });
});

describe('portafolio', () => {
  const valido = (n: string) => `# x\n- Proyecto: ${n}\n- Meta inicio: \n\n| ID | Negocio | Actividad |\n|---|---|---|\n`;
  let n = 0; const id = () => `id${++n}`;
  it('carpeta con README no válido y dos .md válidos, sin recursión', async () => {
    const c = path.join(dir, 'proy'); mkdirSync(path.join(c, 'sub'), { recursive: true });
    writeFileSync(path.join(c, 'README.md'), '# Hola\nnada'); writeFileSync(path.join(c, 'b.md'), valido('B')); writeFileSync(path.join(c, 'a.MD'), valido('A'));
    writeFileSync(path.join(c, 'sub', 'c.md'), valido('C')); writeFileSync(path.join(c, 'x.txt'), valido('T'));
    expect(await listarMd(c)).toEqual(['a.MD', 'b.md', 'README.md']);
    const o = { id: 'k', tipo: 'carpeta' as const, ruta: c };
    const r = await leerOrigen(o);
    expect(r.estado).toBe('ok'); expect(r.proyectos.map(p => p.nombre)).toEqual(['a.MD', 'b.md']);
    expect(r.proyectos[0].ref).toBe('k/a.MD'); expect(r.proyectos[0].modificado).toBeGreaterThan(0);
  });
  it('un archivo que desaparece da "falta"; una carpeta borrada también', async () => {
    const f = path.join(dir, 'p.md'); writeFileSync(f, valido('P'));
    const o = { id: 'f', tipo: 'archivo' as const, ruta: f };
    expect((await leerOrigen(o)).proyectos[0].ref).toBe('f');
    rmSync(f);
    expect(await leerOrigen(o)).toEqual({ estado: 'falta', proyectos: [] });
    expect((await leerOrigen({ id: 'c', tipo: 'carpeta', ruta: path.join(dir, 'nada') })).estado).toBe('falta');
  });
  it('un id desconocido no lee nada', async () => {
    expect(await leerOrigen(undefined)).toEqual({ estado: 'falta', proyectos: [] });
    expect(rutaDeRef([], 'zzz')).toBeNull();
  });
  it('rutaDeRef sólo resuelve .md simples dentro de la carpeta registrada', () => {
    const reg = [{ id: 'c', tipo: 'carpeta' as const, ruta: dir }, { id: 'f', tipo: 'archivo' as const, ruta: path.join(dir, 'a.md') }];
    expect(rutaDeRef(reg, 'c/a.md')).toBe(path.join(dir, 'a.md')); expect(rutaDeRef(reg, 'f')).toBe(path.join(dir, 'a.md'));
    for (const r of ['c', 'c/', 'c/../x.md', 'c/a/b.md', 'c/a.txt', 'c/..\\x.md', 'f/otro.md', 'q/a.md', 42, null]) expect(rutaDeRef(reg, r)).toBeNull();
  });
  it('nunca expone rutas a la página', async () => {
    const o = registrar([], 'carpeta', path.join(dir, 'secreta'), id);
    expect(JSON.stringify(publico(o))).not.toContain(dir); expect(publico(o).nombre).toBe('secreta');
    const f = path.join(dir, 'z.md'); writeFileSync(f, valido('Z'));
    expect(JSON.stringify(await leerOrigen({ id: 'f', tipo: 'archivo', ruta: f }))).not.toContain(dir);
  });
  it('modificados no lee contenido y omite lo inválido o inexistente', async () => {
    const f = path.join(dir, 'm.md'); writeFileSync(f, valido('M'));
    const reg = [{ id: 'f', tipo: 'archivo' as const, ruta: f }, { id: 'c', tipo: 'carpeta' as const, ruta: dir }];
    const r = await fechasModificacion(reg, ['f', 'c/m.md', 'c/nada.md', 'c/../m.md', 'q']);
    expect(Object.keys(r).sort()).toEqual(['c/m.md', 'f']);
    expect(await fechasModificacion(reg, 'no es lista')).toEqual({});
  });
  it('el registro persiste, reutiliza rutas repetidas y tolera archivo dañado', async () => {
    const a = path.join(dir, 'reg.json'), r = await cargarRegistro(a); expect(r).toEqual([]);
    const o1 = registrar(r, 'archivo', '/x/a.md', id), o2 = registrar(r, 'archivo', '/x/a.md', id);
    expect(o1).toBe(o2); await guardarRegistro(a, r);
    expect(await cargarRegistro(a)).toEqual(r);
    writeFileSync(a, '{roto'); expect(await cargarRegistro(a)).toEqual([]);
  });
  it('leerRef y escribirRef: archivo suelto y carpeta, atómico y sin temporales', async () => {
    const f = path.join(dir, 'p.md'), c = path.join(dir, 'proy'); mkdirSync(c); writeFileSync(f, valido('P')); writeFileSync(path.join(c, 'a.md'), valido('A'));
    const reg = [{ id: 'f', tipo: 'archivo' as const, ruta: f }, { id: 'c', tipo: 'carpeta' as const, ruta: c }];
    expect((await leerRef(reg, 'f'))).toMatchObject({ ref: 'f', origen: 'f', nombre: 'p.md', texto: valido('P') });
    expect((await leerRef(reg, 'c/a.md'))).toMatchObject({ ref: 'c/a.md', origen: 'c', nombre: 'a.md' });
    await escribirRef(reg, 'f', 'nuevo F'); await escribirRef(reg, 'c/a.md', 'nuevo A');
    expect(readFileSync(f, 'utf8')).toBe('nuevo F'); expect(readFileSync(path.join(c, 'a.md'), 'utf8')).toBe('nuevo A');
    expect(readdirSync(c)).toEqual(['a.md']); expect(readdirSync(dir).filter(n => n.endsWith('.tmp'))).toEqual([]);
    expect(JSON.stringify(await leerRef(reg, 'f'))).not.toContain(dir);
  });
  it('escribirRef rechaza refs desconocidos o inválidos y no escribe nada', async () => {
    const c = path.join(dir, 'proy'); mkdirSync(c); writeFileSync(path.join(dir, 'fuera.md'), 'intacto'); writeFileSync(path.join(c, 'a.md'), 'A');
    const reg = [{ id: 'c', tipo: 'carpeta' as const, ruta: c }, { id: 'f', tipo: 'archivo' as const, ruta: path.join(c, 'a.md') }];
    for (const r of ['zzz', 'c', 'c/', 'c/../fuera.md', 'c/..\\fuera.md', 'c/sub/x.md', 'c/a.txt', 'f/otro.md', 42, null, undefined]) {
      await expect(escribirRef(reg, r, 'MAL')).rejects.toThrow(); expect(await leerRef(reg, r)).toBeNull();
    }
    await expect(escribirRef(reg, 'f', 42)).rejects.toThrow();
    expect(readFileSync(path.join(dir, 'fuera.md'), 'utf8')).toBe('intacto'); expect(readFileSync(path.join(c, 'a.md'), 'utf8')).toBe('A');
  });
  it('escribirRef no crea archivos que no existen y da un mensaje claro', async () => {
    const c = path.join(dir, 'proy'); mkdirSync(c);
    const reg = [{ id: 'c', tipo: 'carpeta' as const, ruta: c }, { id: 'f', tipo: 'archivo' as const, ruta: path.join(dir, 'borrado.md') }];
    await expect(escribirRef(reg, 'c/nuevo.md', 'x')).rejects.toThrow('ya no existe');
    await expect(escribirRef(reg, 'f', 'x')).rejects.toThrow('ya no existe');
    expect(readdirSync(c)).toEqual([]); expect(readdirSync(dir)).toEqual(['proy']);
    expect(await leerRef(reg, 'c/nuevo.md')).toBeNull();
  });
  it('rutaDeRef acepta nombres válidos en macOS/Linux con : * ? \" < > |', () => {
    const reg = [{ id: 'c', tipo: 'carpeta' as const, ruta: dir }];
    for (const n of ['a:b.md', 'x*y.md', 'q?.md', 'c"d.md', '<e>.md', 'f|g.md']) expect(rutaDeRef(reg, `c/${n}`)).toBe(path.join(dir, n));
  });
  it('pareceArchivoMDexa coincide con el validador del core', () => {
    const tabla = '| ID | Negocio | Actividad |\n|---|---|---|\n';
    expect(pareceArchivoMDexa('- Proyecto: X\n\n' + tabla)).toBe(true);
    expect(pareceArchivoMDexa('* Proyecto: X\n\n' + tabla)).toBe(true);
    expect(pareceArchivoMDexa('- Versión de MDexa: 19\n\n' + tabla)).toBe(true);
    expect(pareceArchivoMDexa('- Versión del gestor: 3\n\n' + tabla)).toBe(true);
    expect(pareceArchivoMDexa('- Proyecto: X\n')).toBe(false);
    expect(pareceArchivoMDexa(tabla)).toBe(false);
    expect(pareceArchivoMDexa('# notas\n- hola: x\n')).toBe(false);
  });
  it('escribir sobre un enlace simbólico conserva el enlace y cambia su destino', async () => {
    const real = path.join(dir, 'real.md'), enlace = path.join(dir, 'enlace.md');
    writeFileSync(real, 'viejo'); symlinkSync(real, enlace);
    await escrituraAtomica(enlace, 'nuevo');
    expect(lstatSync(enlace).isSymbolicLink()).toBe(true);
    expect(readFileSync(real, 'utf8')).toBe('nuevo');
    const reg = [{ id: 'f', tipo: 'archivo' as const, ruta: enlace }];
    await escribirRef(reg, 'f', 'otro');
    expect(lstatSync(enlace).isSymbolicLink()).toBe(true);
    expect(readFileSync(real, 'utf8')).toBe('otro');
  });
});
