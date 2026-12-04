import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { guardarImagenAbs, leerImagenAbs, borrarImagenAbs, cargarRegistro, fechasModificacion, guardarRegistro, leerOrigen, leerRef, escribirRef, listarMd, publico, registrar, rutaDeRef, escrituraAtomica, guardarDato, leerDato, leerMarca, nombreSeguro, rutaImagenSegura, pareceArchivoMDexa, rutaImagenDeRef, guardarImagenRef, leerImagenRef, borrarImagenRef, MAX_IMAGEN, pistasDe, pistaValida, nombreCoincide, pedidoReconexion, nombreMdNuevo, rutaNuevaEnCarpeta, crearNuevo, ArchivoExistente, segmentosRelativos, resolverDentro, rutaRelativaDe, listarDefiniciones, leerDefinicionArchivo, fechaDefinicion, escribirDefinicionArchivo, puedeEscribirCarpeta, nombreDefinicionValido, huellaDe, SUFIJO_DEFINICION } from '../src/archivos';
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

describe('imágenes de un proyecto del Portafolio (por ref)', () => {
  const montar = () => {
    mkdirSync(path.join(dir, 'datos')); mkdirSync(path.join(dir, 'otra'));
    writeFileSync(path.join(dir, 'datos', 'alfa.md'), '# a'); writeFileSync(path.join(dir, 'datos', 'beta.md'), '# b'); writeFileSync(path.join(dir, 'suelto.md'), '# s');
    return [{ id: 'c1', tipo: 'carpeta' as const, ruta: path.join(dir, 'datos') }, { id: 'a1', tipo: 'archivo' as const, ruta: path.join(dir, 'suelto.md') }];
  };
  const png = new Uint8Array([137, 80, 78, 71]).buffer;

  it('guarda, lee y borra en la carpeta de imágenes de SU proyecto, junto al .md', async () => {
    const reg = montar();
    await guardarImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1-a.png', png);
    await guardarImagenRef(reg, 'c1/beta.md', 'beta-imagenes/1-a.png', png);
    await guardarImagenRef(reg, 'a1', 'suelto-imagenes/2-b.png', png);
    expect(readdirSync(path.join(dir, 'datos', 'alfa-imagenes'))).toEqual(['1-a.png']);
    expect(readdirSync(path.join(dir, 'datos', 'beta-imagenes'))).toEqual(['1-a.png']);
    expect(readdirSync(path.join(dir, 'suelto-imagenes'))).toEqual(['2-b.png']);
    expect(new Uint8Array((await leerImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1-a.png'))!)).toEqual(new Uint8Array(png));
    await borrarImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1-a.png');
    expect(await leerImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1-a.png')).toBeNull();
    expect(readdirSync(path.join(dir, 'datos', 'beta-imagenes'))).toEqual(['1-a.png']);
  });

  it.each([
    ['ref desconocido', 'zz/alfa.md', 'alfa-imagenes/1.png'],
    ['ref de carpeta sin nombre', 'c1', 'alfa-imagenes/1.png'],
    ['ref con barras', 'c1/../x.md', 'alfa-imagenes/1.png'],
    ['ref que no es .md', 'c1/alfa.txt', 'alfa-imagenes/1.png'],
    ['ruta con ..', 'c1/alfa.md', '../x.png'],
    ['ruta dentro con ..', 'c1/alfa.md', 'alfa-imagenes/../../x.png'],
    ['subcarpeta', 'c1/alfa.md', 'alfa-imagenes/sub/x.png'],
    ['carpeta que no es de imágenes', 'c1/alfa.md', 'otra/x.png'],
    ['ruta absoluta', 'c1/alfa.md', '/etc/passwd'],
    ['ruta de Windows', 'c1/alfa.md', 'C:/x.png'],
    ['ref que no es texto', 7, 'alfa-imagenes/1.png'],
    ['ruta que no es texto', 'c1/alfa.md', null],
  ])('rechaza %s', async (_n, ref, ruta) => {
    const reg = montar();
    expect(rutaImagenDeRef(reg, ref, ruta)).toBeNull();
    await expect(guardarImagenRef(reg, ref, ruta, png)).rejects.toThrow();
    await expect(borrarImagenRef(reg, ref, ruta)).rejects.toThrow();
    expect(await leerImagenRef(reg, ref, ruta)).toBeNull();
    expect(readdirSync(dir).sort()).toEqual(['datos', 'otra', 'suelto.md']);
  });

  it('no escribe datos que no sean binarios ni imágenes enormes', async () => {
    const reg = montar();
    await expect(guardarImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1.png', 'texto')).rejects.toThrow();
    await expect(guardarImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1.png', new ArrayBuffer(MAX_IMAGEN + 1))).rejects.toThrow();
    expect(readdirSync(path.join(dir, 'datos'))).toEqual(['alfa.md', 'beta.md']);
  });

  it('una carpeta de imágenes que es un enlace simbólico no se usa (no se sale de la carpeta)', async () => {
    const reg = montar();
    symlinkSync(path.join(dir, 'otra'), path.join(dir, 'datos', 'alfa-imagenes'));
    await expect(guardarImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1.png', png)).rejects.toThrow(/enlace/);
    expect(readdirSync(path.join(dir, 'otra'))).toEqual([]);
    expect(await leerImagenRef(reg, 'c1/alfa.md', 'alfa-imagenes/1.png')).toBeNull();
  });
});

describe('compartir un portafolio y crear proyectos (Portafolio)', () => {
  const reg = (): ReturnType<typeof registrar>[] => {
    mkdirSync(path.join(dir, 'equipo'));
    const r: ReturnType<typeof registrar>[] = [];
    registrar(r, 'carpeta', path.join(dir, 'equipo'), () => 'c1');
    registrar(r, 'archivo', path.join(dir, 'suelto.md'), () => 'a1');
    return r;
  };

  it('las pistas salen sólo de orígenes registrados y se ignora lo demás', () => {
    const r = reg();
    expect(pistasDe(r, ['c1', 'a1', 'zz', 5, '../x'])).toEqual({ c1: path.join(dir, 'equipo'), a1: path.join(dir, 'suelto.md') });
    expect(pistasDe(r, 'c1')).toEqual({});
  });

  it('la pista de un archivo importado sólo vale si es una ruta absoluta razonable', () => {
    expect(pistaValida(path.join(dir, 'x'))).toBe(path.normalize(path.join(dir, 'x')));
    for (const mala of ['relativa/x', '', 5, null, undefined, `${dir}/a\0b`, `${dir}/a\nb`, '/' + 'a'.repeat(1030)]) expect(pistaValida(mala)).toBeNull();
  });

  it('el pedido de reconexión valida tipo y nombre (sin rutas ni separadores) y descarta la pista mala', () => {
    expect(pedidoReconexion({ tipo: 'carpeta', nombre: 'Equipo', pista: path.join(dir, 'e') })).toEqual({ tipo: 'carpeta', nombre: 'Equipo', pista: path.normalize(path.join(dir, 'e')) });
    expect(pedidoReconexion({ tipo: 'archivo', nombre: 'a.md', pista: '../../etc' })).toEqual({ tipo: 'archivo', nombre: 'a.md', pista: null });
    for (const mal of [null, 5, {}, { tipo: 'url', nombre: 'a' }, { tipo: 'archivo', nombre: '../a.md' }, { tipo: 'archivo', nombre: 'a/b.md' }, { tipo: 'archivo', nombre: '' }, { tipo: 'archivo', nombre: 'a'.repeat(300) }]) expect(pedidoReconexion(mal)).toBeNull();
  });

  it('lo elegido debe llamarse como pedía el portafolio (sin distinguir mayúsculas)', () => {
    expect(nombreCoincide('Gamma.md', path.join(dir, 'x', 'gamma.MD'))).toBe(true);
    expect(nombreCoincide('gamma.md', path.join(dir, 'x', 'beta.md'))).toBe(false);
    expect(nombreCoincide('', path.join(dir, 'x'))).toBe(false);
  });

  it('nombre de un .md nuevo: un solo componente, con .md y sin nombres reservados', () => {
    expect(nombreMdNuevo('mi-proyecto')).toBe('mi-proyecto.md');
    expect(nombreMdNuevo('../../etc/pwn.md')).not.toMatch(/[\\/]/);
    expect(nombreMdNuevo('a:b*c.md')).toBe('a-b-c.md');
    expect(nombreMdNuevo('con')).toBe('_con.md');
    for (const mal of ['', '   ', '...', 5, null]) expect(nombreMdNuevo(mal)).toBeNull();
  });

  it('crea un archivo nuevo en la carpeta de un origen registrado y nunca pisa uno existente', async () => {
    const r = reg(), ruta = rutaNuevaEnCarpeta(r, 'c1', 'nuevo');
    expect(ruta).toBe(path.join(dir, 'equipo', 'nuevo.md'));
    await crearNuevo(ruta!, 'contenido A');
    expect(readFileSync(ruta!, 'utf8')).toBe('contenido A');
    await expect(crearNuevo(ruta!, 'otro')).rejects.toBeInstanceOf(ArchivoExistente);
    expect(readFileSync(ruta!, 'utf8')).toBe('contenido A');
    await expect(crearNuevo(ruta!, 5)).rejects.toThrow();
  });

  it('sólo crea dentro de carpetas registradas: un archivo suelto, un id falso o un nombre con rutas no sirven', () => {
    const r = reg();
    expect(rutaNuevaEnCarpeta(r, 'a1', 'x')).toBeNull();
    expect(rutaNuevaEnCarpeta(r, 'zz', 'x')).toBeNull();
    expect(rutaNuevaEnCarpeta(r, 5, 'x')).toBeNull();
    expect(rutaNuevaEnCarpeta(r, 'c1', '')).toBeNull();
    const peligro = rutaNuevaEnCarpeta(r, 'c1', '../../fuera');
    expect(path.relative(path.join(dir, 'equipo'), peligro!).startsWith('..')).toBe(false);
  });
});

describe('portafolio compartido: rutas relativas seguras', () => {
  it('segmentosRelativos acepta relativas simples y rechaza absolutas, `..`, `\\`, `:`, vacíos y control', () => {
    expect(segmentosRelativos('.')).toEqual([]);
    expect(segmentosRelativos('Ventas/alfa.md')).toEqual(['Ventas', 'alfa.md']);
    for (const mala of ['', '/etc/passwd', '../x', 'a/../b', 'a/./b', 'a//b', 'a/', 'C:/x', 'C:\\x', 'a\\b', 'a/\0b', ' a', 'a/ b', 'a/b\n', 1, null, undefined, 'a/'.repeat(13) + 'b', 'x'.repeat(2000)]) expect(segmentosRelativos(mala as never)).toBeNull();
  });

  it('resolverDentro devuelve la ruta sólo si existe, es del tipo pedido y no sale de la carpeta', async () => {
    mkdirSync(path.join(dir, 'Equipo', 'Ops'), { recursive: true });
    writeFileSync(path.join(dir, 'Equipo', 'Ops', 'a.md'), 'x'); writeFileSync(path.join(dir, 'Equipo', 'nota.txt'), 'x');
    const base = path.join(dir, 'Equipo');
    expect(await resolverDentro(base, 'archivo', 'Ops/a.md')).toBe(path.join(base, 'Ops', 'a.md'));
    expect(await resolverDentro(base, 'carpeta', 'Ops')).toBe(path.join(base, 'Ops'));
    expect(await resolverDentro(base, 'carpeta', '.')).toBe(base);
    expect(await resolverDentro(base, 'archivo', 'Ops')).toBeNull();          // es carpeta
    expect(await resolverDentro(base, 'carpeta', 'Ops/a.md')).toBeNull();      // es archivo
    expect(await resolverDentro(base, 'archivo', 'nota.txt')).toBeNull();      // no es .md
    expect(await resolverDentro(base, 'archivo', 'Ops/no-existe.md')).toBeNull();
    expect(await resolverDentro(base, 'archivo', '../Equipo/Ops/a.md')).toBeNull();
    expect(await resolverDentro(base, 'archivo', path.join(base, 'Ops', 'a.md'))).toBeNull();   // absoluta
  });

  it('un enlace simbólico que escapa de la carpeta compartida se rechaza; uno que se queda dentro, no', async () => {
    mkdirSync(path.join(dir, 'Equipo', 'Real'), { recursive: true }); mkdirSync(path.join(dir, 'Secreto'), { recursive: true });
    writeFileSync(path.join(dir, 'Secreto', 's.md'), 'x'); writeFileSync(path.join(dir, 'Equipo', 'Real', 'r.md'), 'x');
    try {
      symlinkSync(path.join(dir, 'Secreto'), path.join(dir, 'Equipo', 'Fuga'), 'dir');
      symlinkSync(path.join(dir, 'Secreto', 's.md'), path.join(dir, 'Equipo', 'fuga.md'));
      symlinkSync(path.join(dir, 'Equipo', 'Real'), path.join(dir, 'Equipo', 'Alias'), 'dir');
    } catch { return; }   // sin permiso para enlaces (Windows sin modo desarrollador): no se puede probar aquí
    const base = path.join(dir, 'Equipo');
    expect(await resolverDentro(base, 'carpeta', 'Fuga')).toBeNull();
    expect(await resolverDentro(base, 'archivo', 'Fuga/s.md')).toBeNull();
    expect(await resolverDentro(base, 'archivo', 'fuga.md')).toBeNull();
    expect(await resolverDentro(base, 'archivo', 'Alias/r.md')).toBe(path.join(base, 'Alias', 'r.md'));
  });

  it('rutaRelativaDe: relativa con `/`, `.` para la propia carpeta y null si queda fuera', async () => {
    mkdirSync(path.join(dir, 'Equipo', 'Ops'), { recursive: true }); mkdirSync(path.join(dir, 'Otro'), { recursive: true });
    writeFileSync(path.join(dir, 'Equipo', 'Ops', 'a.md'), 'x'); writeFileSync(path.join(dir, 'Otro', 'b.md'), 'x');
    const base = path.join(dir, 'Equipo');
    expect(await rutaRelativaDe(base, path.join(base, 'Ops', 'a.md'))).toBe('Ops/a.md');
    expect(await rutaRelativaDe(base, base)).toBe('.');
    expect(await rutaRelativaDe(base, path.join(dir, 'Otro', 'b.md'))).toBeNull();
    expect(await rutaRelativaDe(base, path.join(dir, 'Equipo-hermana'))).toBeNull();   // no existe
  });
});

describe('portafolio compartido: definición', () => {
  const nombre = 'Proyectos' + SUFIJO_DEFINICION;
  it('nombreDefinicionValido sólo acepta nombres simples con el sufijo', () => {
    expect(nombreDefinicionValido(nombre)).toBe(true);
    for (const n of ['x.json', '../' + nombre, 'a/' + nombre, 'a\\' + nombre, SUFIJO_DEFINICION, '.' + nombre, 'a:' + nombre, 7]) expect(nombreDefinicionValido(n)).toBe(false);
  });

  it('crear no pisa; reemplazar exige la huella vigente; no deja temporales', async () => {
    const r1 = await escribirDefinicionArchivo(dir, nombre, 'uno', null);
    expect(r1).toMatchObject({ ok: true, hash: huellaDe('uno') });
    expect(await escribirDefinicionArchivo(dir, nombre, 'otro', null)).toMatchObject({ ok: false, motivo: 'existe' });
    expect(readFileSync(path.join(dir, nombre), 'utf8')).toBe('uno');
    expect(await escribirDefinicionArchivo(dir, nombre, 'dos', huellaDe('viejo'))).toMatchObject({ ok: false, motivo: 'cambio' });
    expect(readFileSync(path.join(dir, nombre), 'utf8')).toBe('uno');
    expect(await escribirDefinicionArchivo(dir, nombre, 'dos', huellaDe('uno'))).toMatchObject({ ok: true });
    expect(readFileSync(path.join(dir, nombre), 'utf8')).toBe('dos');
    expect(readdirSync(dir)).toEqual([nombre]);
  });

  it('dos escrituras con la misma huella: sólo una gana', async () => {
    await escribirDefinicionArchivo(dir, nombre, 'base', null);
    const h = huellaDe('base');
    const [a, b] = [await escribirDefinicionArchivo(dir, nombre, 'A', h), await escribirDefinicionArchivo(dir, nombre, 'B', h)];
    expect(a.ok).toBe(true); expect(b).toMatchObject({ ok: false, motivo: 'cambio' });
    expect(readFileSync(path.join(dir, nombre), 'utf8')).toBe('A');
  });

  it('rechaza nombres con carpetas, textos que no son cadena y definiciones gigantes; no sigue enlaces simbólicos', async () => {
    expect(await escribirDefinicionArchivo(dir, '../' + nombre, 'x', null)).toMatchObject({ ok: false, motivo: 'error' });
    expect(await escribirDefinicionArchivo(dir, nombre, 5, null)).toMatchObject({ ok: false, motivo: 'error' });
    expect(await escribirDefinicionArchivo(dir, nombre, 'x'.repeat(2 * 1024 * 1024), null)).toMatchObject({ ok: false, motivo: 'error' });
    writeFileSync(path.join(dir, 'real.txt'), 'real');
    try { symlinkSync(path.join(dir, 'real.txt'), path.join(dir, nombre)); } catch { return; }
    expect(await escribirDefinicionArchivo(dir, nombre, 'x', huellaDe('real'))).toMatchObject({ ok: false, motivo: 'error' });
    expect(readFileSync(path.join(dir, 'real.txt'), 'utf8')).toBe('real');
  });

  it('leer, sondear y listar: sólo definiciones, nunca los .md de los proyectos', async () => {
    writeFileSync(path.join(dir, 'p.md'), '# x'); writeFileSync(path.join(dir, 'nota.json'), '{}');
    await escribirDefinicionArchivo(dir, nombre, 'hola', null);
    expect(await listarDefiniciones(dir)).toEqual([nombre]);
    expect(await leerDefinicionArchivo(dir, nombre)).toMatchObject({ estado: 'ok', texto: 'hola', hash: huellaDe('hola') });
    expect(await leerDefinicionArchivo(dir, 'Otro' + SUFIJO_DEFINICION)).toEqual({ estado: 'falta' });
    expect(await leerDefinicionArchivo(dir, '../x' + SUFIJO_DEFINICION)).toEqual({ estado: 'falta' });
    expect(typeof (await fechaDefinicion(dir, nombre))).toBe('number');
    expect(await fechaDefinicion(dir, 'Otro' + SUFIJO_DEFINICION)).toBeNull();
    expect(await listarDefiniciones(path.join(dir, 'no-existe'))).toEqual([]);
    expect(await puedeEscribirCarpeta(dir)).toBe(true);
    expect(await puedeEscribirCarpeta(path.join(dir, 'no-existe'))).toBe(false);
  });
});

describe('imágenes del archivo abierto (guardarImagenAbs, leerImagenAbs, borrarImagenAbs)', () => {
  const png = new Uint8Array([137, 80, 78, 71, 1, 2, 3]).buffer;
  it('guarda, lee y borra dentro de la carpeta de imágenes', async () => {
    const abs = path.join(dir, 'p-imagenes', 'a.png');
    await guardarImagenAbs(abs, png);
    expect(new Uint8Array((await leerImagenAbs(abs))!)).toEqual(new Uint8Array(png));
    await borrarImagenAbs(abs);
    expect(await leerImagenAbs(abs)).toBeNull();
  });
  it('rechaza datos no binarios y de más de 20 MB sin escribir nada', async () => {
    const abs = path.join(dir, 'p-imagenes', 'g.png');
    await expect(guardarImagenAbs(abs, 'texto')).rejects.toThrow();
    await expect(guardarImagenAbs(abs, new Uint8Array(MAX_IMAGEN + 1).buffer)).rejects.toThrow(/grande/);
    expect(readdirSync(dir)).toEqual([]);
  });
  it('no escribe ni lee a través de enlaces simbólicos (carpeta ni imagen)', async () => {
    const fuera = path.join(dir, 'fuera'); mkdirSync(fuera); writeFileSync(path.join(fuera, 'secreto.txt'), 'NO TOCAR');
    symlinkSync(fuera, path.join(dir, 'a-imagenes'), 'dir');
    await expect(guardarImagenAbs(path.join(dir, 'a-imagenes', 'x.png'), png)).rejects.toThrow(/enlace/);
    expect(readdirSync(fuera)).toEqual(['secreto.txt']);
    mkdirSync(path.join(dir, 'b-imagenes'));
    symlinkSync(path.join(fuera, 'secreto.txt'), path.join(dir, 'b-imagenes', 'e.png'));
    await expect(guardarImagenAbs(path.join(dir, 'b-imagenes', 'e.png'), png)).rejects.toThrow(/enlace/);
    expect(await leerImagenAbs(path.join(dir, 'b-imagenes', 'e.png'))).toBeNull();
    expect(readFileSync(path.join(fuera, 'secreto.txt'), 'utf8')).toBe('NO TOCAR');
    await borrarImagenAbs(path.join(dir, 'b-imagenes', 'e.png'));   // quita el enlace, nunca el destino
    expect(readFileSync(path.join(fuera, 'secreto.txt'), 'utf8')).toBe('NO TOCAR');
  });
});
