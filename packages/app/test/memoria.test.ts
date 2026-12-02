import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { actividadNueva, conEstado, parseMD, VERSION_MDEXA } from '@mdexa/core';
import { crearAlmacenamientoMemoria, CLAVE_ULTIMO } from '../src/almacenamiento/memoria';
import { Sesion } from '../src/estado/sesion';

const MD = `# P\n\n- Proyecto: P\n- Meta inicio: 2026-10-01\n- Meta fin: 2026-12-01\n- Versión de MDexa: ${VERSION_MDEXA} (v1.34.1)\n\n| ID | Actividad | Estado | Repite |\n|---|---|---|---|\n| 1 | Uno | Planeado | |\n| 2 | Dos | Backlog | |\n`;
const MD_NUEVO = MD.replace(`${VERSION_MDEXA} (v1.34.1)`, `${VERSION_MDEXA + 5} (v9.0.0)`);

let guardado: Record<string, string>;
beforeEach(() => {
  guardado = {};
  (globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: k => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = String(v); }, removeItem: k => { delete guardado[k]; }, clear: () => { guardado = {}; }, key: () => null, length: 0 } as Storage;
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

const sesionCon = (texto = MD, confirmar = true) => {
  const avisos: string[] = [], pregunta: string[] = [];
  const alm = crearAlmacenamientoMemoria(async () => ({ nombre: 'p.md', texto }));
  const s = new Sesion({ almacen: alm, usuario: 'Ana', ui: { confirmar: async m => { pregunta.push(m); return confirmar; }, avisar: m => avisos.push(m), pedirUsuario: async () => 'Ana' } });
  return { s, alm, avisos, pregunta };
};
const guardada = () => JSON.parse(guardado[CLAVE_ULTIMO]!) as { nombre: string; texto: string; fecha: string };
const cambiarEstado = (s: Sesion) => s.editar(x => ({ ...x, actividades: x.actividades.map(a => (a.id === 1 ? conEstado(a, 'En progreso') : a)) }));

describe('Almacenamiento en memoria (copia local)', () => {
  it('declara copia local, sin imágenes ni relectura', async () => {
    const alm = crearAlmacenamientoMemoria(async () => null);
    expect(alm.copiaLocal).toBe(true);
    expect(await alm.releer()).toBeNull();
    expect(alm.imagenesDisponibles()).toBe(false);
    expect((await alm.pedirCarpeta()).ok).toBe(false);
  });
  it('abrir guarda la copia en mdexa.ultimo con el formato del HTML (nombre, texto, fecha)', async () => {
    const alm = crearAlmacenamientoMemoria(async () => ({ nombre: 'a.md', texto: MD }));
    await alm.abrir();
    expect(guardada()).toMatchObject({ nombre: 'a.md', texto: MD });
    expect(new Date(guardada().fecha).getTime()).toBeGreaterThan(0);
  });
  it('reabrirUltimo restaura la copia, la marca como restaurada y tolera datos dañados', async () => {
    guardado[CLAVE_ULTIMO] = JSON.stringify({ nombre: 'z.md', texto: MD, fecha: '2026-01-01T00:00:00Z' });
    expect(await crearAlmacenamientoMemoria().reabrirUltimo!()).toEqual({ nombre: 'z.md', texto: MD, restaurado: true });
    guardado[CLAVE_ULTIMO] = '{no es json';
    expect(await crearAlmacenamientoMemoria().reabrirUltimo!()).toBeNull();
    delete guardado[CLAVE_ULTIMO];
    expect(await crearAlmacenamientoMemoria().reabrirUltimo!()).toBeNull();
  });
  it('sin localStorage no falla', async () => {
    (globalThis as unknown as { localStorage: unknown }).localStorage = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
    const alm = crearAlmacenamientoMemoria(async () => ({ nombre: 'a.md', texto: MD }));
    await expect(alm.abrir()).resolves.toBeTruthy(); await expect(alm.escribir('x')).resolves.toBeUndefined();
    expect(await alm.reabrirUltimo!()).toBeNull();
  });
});

describe('Sesion sobre la copia local', () => {
  it('abrir queda en lectura sin cambios; Editar no pide confirmación ni escribe candado', async () => {
    const { s, pregunta } = sesionCon();
    await s.abrir();
    expect(s.getSnapshot()).toMatchObject({ modo: 'lectura', copiaLocal: true, copiaRestaurada: false, sinDescargar: false });
    await s.tomar();
    expect(s.getSnapshot().modo).toBe('edicion'); expect(pregunta).toEqual([]);
    expect(s.getSnapshot().doc!.candado).toBeNull();
    expect(parseMD(guardada().texto).candado).toBeNull();
    s.destruir();
  });
  it('editar actualiza la copia del navegador, anota la bitácora y avisa de cambios sin descargar', async () => {
    const { s } = sesionCon();
    await s.abrir(); await s.tomar();
    cambiarEstado(s); await s.esperar();
    expect(s.getSnapshot().sinDescargar).toBe(true);
    const d = parseMD(guardada().texto);
    expect(d.actividades[0].estado).toBe('En progreso');
    expect(d.bitacora[0]).toMatchObject({ autor: 'Ana', act: 1, accion: 'cambió' });
    s.marcarDescargado();
    expect(s.getSnapshot().sinDescargar).toBe(false);
    s.destruir();
  });
  it('deshacer y rehacer funcionan y siguen actualizando la copia', async () => {
    const { s } = sesionCon();
    await s.abrir(); await s.tomar();
    cambiarEstado(s); await s.esperar();
    s.deshacer(); await s.esperar();
    expect(s.getSnapshot().doc!.actividades[0].estado).toBe('Planeado');
    expect(parseMD(guardada().texto).actividades[0].estado).toBe('Planeado');
    s.rehacer(); await s.esperar();
    expect(parseMD(guardada().texto).actividades[0].estado).toBe('En progreso');
    s.destruir();
  });
  it('las recurrentes se crean igual que en edición normal', async () => {
    const md = MD.replace('| 1 | Uno | Planeado | |', '| 1 | Uno | Planeado | Cada día |');
    const { s } = sesionCon(md);
    await s.abrir(); await s.tomar();
    s.editar(x => ({ ...x, actividades: x.actividades.map(a => (a.id === 1 ? conEstado(a, 'Terminado') : a)) })); await s.esperar();
    expect(s.getSnapshot().doc!.actividades.length).toBe(3);
    s.destruir();
  });
  it('Salir de edición confirma si hay cambios sin descargar y conserva la copia', async () => {
    const { s, pregunta } = sesionCon(MD, false);
    await s.abrir(); await s.tomar(); cambiarEstado(s); await s.esperar();
    expect(await s.soltar()).toBe(false); expect(s.getSnapshot().modo).toBe('edicion');
    expect(pregunta[0]).toContain('no has descargado');
    s.marcarDescargado();
    expect(await s.soltar()).toBe(true); expect(s.getSnapshot().modo).toBe('lectura');
    expect(pregunta.length).toBe(1);
    expect(s.getSnapshot().doc!.actividades[0].estado).toBe('En progreso');
    s.destruir();
  });
  it('sin cambios se sale sin preguntar', async () => {
    const { s, pregunta } = sesionCon();
    await s.abrir(); await s.tomar();
    expect(await s.soltar()).toBe(true); expect(pregunta).toEqual([]);
    s.destruir();
  });
  it('al reiniciar restaura la copia guardada; Editar pide confirmar y se puede declinar', async () => {
    guardado[CLAVE_ULTIMO] = JSON.stringify({ nombre: 'z.md', texto: MD, fecha: '2026-01-01T00:00:00Z' });
    const no = sesionCon(MD, false);
    await no.s.iniciar();
    expect(no.s.getSnapshot()).toMatchObject({ nombre: 'z.md', modo: 'lectura', copiaRestaurada: true });
    await no.s.tomar();
    expect(no.s.getSnapshot().modo).toBe('lectura'); expect(no.pregunta[0]).toContain('copia guardada en este navegador');
    const si = sesionCon(MD, true);
    await si.s.iniciar(); await si.s.tomar();
    expect(si.s.getSnapshot().modo).toBe('edicion');
    no.s.destruir(); si.s.destruir();
  });
  it('un archivo de versión más nueva no se edita', async () => {
    const { s, avisos } = sesionCon(MD_NUEVO);
    await s.abrir(); await s.tomar();
    expect(s.getSnapshot()).toMatchObject({ modo: 'lectura', masNuevo: true }); expect(avisos.at(-1)).toContain('versión más nueva');
    s.destruir();
  });
  it('las notas se escriben en lectura sobre la copia, sin candado', async () => {
    const { s } = sesionCon();
    await s.abrir();
    const ok = await s.editarSinTomar(d => ({ ...d, notas: [...d.notas, { act: 1, fecha: '2026-11-01T10:00:00.000Z', autor: 'Ana', texto: 'hola' }] }));
    expect(ok).toBe(true);
    expect(s.getSnapshot()).toMatchObject({ modo: 'lectura', sinDescargar: true });
    expect(parseMD(guardada().texto).notas[0]).toMatchObject({ texto: 'hola' });
    s.destruir();
  });
  it('Refrescar avisa que hay que volver a abrir el archivo', async () => {
    const { s, avisos } = sesionCon();
    await s.abrir(); await s.refrescar();
    expect(avisos.at(-1)).toContain('Abrir .md');
    s.destruir();
  });
  it('Nuevo archivo queda en edición, sin candado y sin descargar; abrir otro con cambios pide confirmar', async () => {
    const { s, pregunta } = sesionCon(MD, true);
    await s.abrir();
    const doc = { ...s.getSnapshot().doc!, actividades: [actividadNueva(s.getSnapshot().doc!, { actividad: 'Copiada' })] };
    expect(await s.nuevoArchivo(doc, 'sprint.md')).toBe(true);
    expect(s.getSnapshot()).toMatchObject({ nombre: 'sprint.md', modo: 'edicion', sinDescargar: true });
    expect(parseMD(guardada().texto).candado).toBeNull(); expect(guardada().nombre).toBe('sprint.md');
    await s.abrir();
    expect(pregunta.length).toBe(1); expect(s.getSnapshot()).toMatchObject({ nombre: 'p.md', modo: 'lectura', sinDescargar: false });
    s.destruir();
  });
});
