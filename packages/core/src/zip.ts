/**
 * Escritor ZIP mínimo, sin dependencias: método «store» (sin comprimir), CRC-32, nombres UTF-8 (bandera 0x0800) y
 * permisos de archivo normales (0644). Sin ZIP64: hasta 65 535 archivos y 4 GB. Abre con Archive Utility de macOS,
 * el Explorador de Windows, `unzip` y cualquier otra herramienta. `leerZip` lo vuelve a leer (para comprobarlo).
 */

export interface EntradaZip {
  /** Ruta dentro del ZIP con `/` (sin `..`, sin ruta absoluta, sin barras invertidas); se valida */
  nombre: string;
  datos: string | Uint8Array;
  /** Fecha de modificación (hora local); por omisión, ahora */
  fecha?: Date;
}

const TABLA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

/** CRC-32 (IEEE 802.3), el que usa ZIP */
export function crc32(datos: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < datos.length; i++) c = TABLA[(c ^ datos[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const MAX = 0xffffffff, MAX_ENTRADAS = 0xffff;
const utf8 = new TextEncoder();

/** Fecha y hora en el formato MS-DOS que usa ZIP (2 segundos de resolución, desde 1980) */
export function fechaDos(f: Date): { fecha: number; hora: number } {
  const y = Math.min(2107, Math.max(1980, f.getFullYear()));
  return { fecha: ((y - 1980) << 9) | ((f.getMonth() + 1) << 5) | f.getDate(), hora: (f.getHours() << 11) | (f.getMinutes() << 5) | (f.getSeconds() >> 1) };
}

/** ¿Es un nombre de entrada válido y seguro? (no se sale de la carpeta al extraer) */
export function nombreZipValido(n: string): boolean {
  if (!n || n.startsWith('/') || n.includes('\\') || n.includes('\0') || /^[a-zA-Z]:/.test(n)) return false;
  return n.split('/').every(p => p !== '' && p !== '.' && p !== '..') && utf8.encode(n).length <= 0xffff;
}

export function crearZip(entradas: EntradaZip[], ahora: Date = new Date()): Uint8Array {
  if (entradas.length > MAX_ENTRADAS) throw new Error('Demasiados archivos para un ZIP');
  const vistos = new Set<string>(), partes: Uint8Array[] = [], central: Uint8Array[] = [];
  let pos = 0;
  for (const e of entradas) {
    if (!nombreZipValido(e.nombre)) throw new Error(`Nombre no válido en el ZIP: ${e.nombre}`);
    const clave = e.nombre.toLowerCase();
    if (vistos.has(clave)) throw new Error(`Nombre repetido en el ZIP: ${e.nombre}`);
    vistos.add(clave);
    const nombre = utf8.encode(e.nombre), datos = typeof e.datos === 'string' ? utf8.encode(e.datos) : e.datos, crc = crc32(datos), { fecha, hora } = fechaDos(e.fecha ?? ahora);
    if (datos.length > MAX || pos > MAX) throw new Error('El ZIP es demasiado grande');
    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true); loc.setUint16(8, 0, true);
    loc.setUint16(10, hora, true); loc.setUint16(12, fecha, true); loc.setUint32(14, crc, true); loc.setUint32(18, datos.length, true); loc.setUint32(22, datos.length, true);
    loc.setUint16(26, nombre.length, true); loc.setUint16(28, 0, true);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 0x031e, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true);
    cen.setUint16(12, hora, true); cen.setUint16(14, fecha, true); cen.setUint32(16, crc, true); cen.setUint32(20, datos.length, true); cen.setUint32(24, datos.length, true);
    cen.setUint16(28, nombre.length, true); cen.setUint16(30, 0, true); cen.setUint16(32, 0, true); cen.setUint16(34, 0, true); cen.setUint16(36, 0, true);
    cen.setUint32(38, (0o100644 << 16) >>> 0, true); cen.setUint32(42, pos, true);
    const l = new Uint8Array(loc.buffer);
    partes.push(l, nombre, datos); pos += l.length + nombre.length + datos.length;
    central.push(new Uint8Array(cen.buffer), nombre);
  }
  const tamCentral = central.reduce((s, x) => s + x.length, 0);
  if (pos + tamCentral > MAX) throw new Error('El ZIP es demasiado grande');
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(4, 0, true); fin.setUint16(6, 0, true); fin.setUint16(8, entradas.length, true); fin.setUint16(10, entradas.length, true);
  fin.setUint32(12, tamCentral, true); fin.setUint32(16, pos, true); fin.setUint16(20, 0, true);
  const todo = [...partes, ...central, new Uint8Array(fin.buffer)], salida = new Uint8Array(pos + tamCentral + 22);
  let o = 0; for (const x of todo) { salida.set(x, o); o += x.length; }
  return salida;
}

export interface EntradaLeida { nombre: string; datos: Uint8Array; crc: number; utf8: boolean; metodo: number; fecha: { fecha: number; hora: number } }

/** Lee un ZIP «store» por su directorio central (lanza si la estructura o algún CRC no es válido). Sirve para comprobar `crearZip`. */
export function leerZip(b: Uint8Array): EntradaLeida[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), dec = new TextDecoder('utf-8', { fatal: true });
  let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('No es un ZIP (falta el final del directorio central)');
  const n = v.getUint16(e + 10, true), tam = v.getUint32(e + 12, true), ini = v.getUint32(e + 16, true);
  if (ini + tam > e) throw new Error('Directorio central fuera de rango');
  const out: EntradaLeida[] = []; let p = ini;
  for (let i = 0; i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Cabecera central no válida');
    const flag = v.getUint16(p + 8, true), metodo = v.getUint16(p + 10, true), hora = v.getUint16(p + 12, true), fecha = v.getUint16(p + 14, true), crc = v.getUint32(p + 16, true);
    const cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const nombre = dec.decode(b.subarray(p + 46, p + 46 + nl));
    if (v.getUint32(off, true) !== 0x04034b50) throw new Error('Cabecera local no válida');
    const lnl = v.getUint16(off + 26, true), lel = v.getUint16(off + 28, true), d0 = off + 30 + lnl + lel;
    if (metodo !== 0 || cs !== us) throw new Error('Sólo se leen archivos sin comprimir');
    const datos = b.slice(d0, d0 + us);
    if (crc32(datos) !== crc) throw new Error(`CRC incorrecto en ${nombre}`);
    out.push({ nombre, datos, crc, utf8: (flag & 0x0800) !== 0, metodo, fecha: { fecha, hora } });
    p += 46 + nl + el + cl;
  }
  return out;
}

const RESERVADOS = new Set(['con', 'prn', 'aux', 'nul', ...Array.from({ length: 9 }, (_, i) => `com${i + 1}`), ...Array.from({ length: 9 }, (_, i) => `lpt${i + 1}`)]);

/** Nombre de archivo seguro y portable (minúsculas, sin acentos, sólo a-z 0-9 y guiones; nunca un nombre reservado de Windows ni vacío) */
export function nombreArchivoSeguro(nombre: string, respaldo = 'archivo'): string {
  let s = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/g, '');
  if (!s) s = respaldo;
  return RESERVADOS.has(s) ? s + '-1' : s;
}

/** Bases únicas (sin distinguir mayúsculas) para que ningún par de archivos del ZIP choque: repetidos reciben -2, -3… */
export function nombresUnicos(bases: string[], reservados: Iterable<string> = []): string[] {
  const usados = new Set([...reservados].map(x => x.toLowerCase()));
  return bases.map(b => {
    let n = b, i = 1;
    while (usados.has(n.toLowerCase())) n = `${b}-${++i}`;
    usados.add(n.toLowerCase()); return n;
  });
}
