import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { candadoNuevo, parseMD, toMD, type Documento } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';
import { EditorPortafolio, INACTIVIDAD_SUELTA, contarCambios } from '../src/estado/editorPortafolio';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8');
const md = (nombre: string) => demo.replaceAll('Lanzamiento Portal de Clientes', nombre);
const orig = (id: string): Origen => ({ id, tipo: 'archivo', nombre: id });

/** Almacén falso: guarda cada escritura (para comprobar que sólo se escribe lo que cambió) */
function falso(disco: Record<string, string>) {
  let reloj = 1;
  const mod: Record<string, number> = Object.fromEntries(Object.keys(disco).map(k => [k, reloj]));
  const escrituras: string[] = [];
  const alm: AlmacenPortafolios & { disco: typeof disco; escrituras: string[]; permiso: Record<string, boolean> } = {
    disco, escrituras, permiso: {},
    disponible: () => true,
    listar: async () => [{ id: 'p', nombre: 'P', origenes: Object.keys(disco).map(orig) } as Portafolio],
    guardar: async () => {}, agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async id => ({ estado: 'ok', proyectos: disco[id] === undefined ? [] : [{ ref: id, origen: id, nombre: id + '.md', texto: disco[id]!, modificado: mod[id]! } as ProyectoLeido] }),
    modificados: async refs => Object.fromEntries(refs.map(r => [r, mod[r]!])),
    pedirPermiso: async () => true,
    releer: async ref => (disco[ref] === undefined ? null : { ref, origen: ref, nombre: ref + '.md', texto: disco[ref]!, modificado: mod[ref]! }),
    escribir: async (ref, texto) => { disco[ref] = texto; mod[ref] = ++reloj; escrituras.push(ref); },
    permisoEscritura: async ref => alm.permiso[ref] !== false,
  };
  return alm;
}

async function armar(extra: Record<string, string> = {}) {
  const alm = falso({ a: md('Alfa'), b: md('Beta'), c: md('Gamma'), ...extra });
  const store = new StorePortafolios(alm);
  await store.iniciar();
  const avisos: string[] = [];
  const editor = new EditorPortafolio({
    almacen: alm, store, usuario: () => 'Ana', latidoMs: 60e3,
    ui: { confirmar: async () => true, avisar: m => { avisos.push(m); }, pedirUsuario: async () => 'Ana' },
  });
  return { alm, store, editor, avisos };
}
const ids = (e: EditorPortafolio, clave: string) => [...e.getSnapshot().fusion.origen].filter(([, v]) => v.clave === clave).map(([k]) => k);
const estadoDe = (alm: { disco: Record<string, string> }, ref: string, id: number) => parseMD(alm.disco[ref]!).actividades.find(a => a.id === id)!.estado;
const cambiarEstados = (aIds: number[], estado: 'Terminado' | 'Backlog') => (d: Documento): Documento => ({ ...d, actividades: d.actividades.map(a => (aIds.includes(a.id) ? { ...a, estado, terminada: estado === 'Terminado' ? '2026-11-06' : '' } : a)) });
const luis = (texto: string) => toMD({ ...parseMD(texto), candado: candadoNuevo(null, 'Luis') });

describe('EditorPortafolio', () => {
  it('toma el proyecto al primer cambio y sólo escribe ese archivo', async () => {
    const { alm, editor, avisos } = await armar();
    const antes = { b: alm.disco.b, c: alm.disco.c };
    const [id] = ids(editor, 'a');
    editor.editar(cambiarEstados([id!], 'Backlog'));
    await editor.esperar();
    expect(estadoDe(alm, 'a', 1)).toBe('Backlog');
    expect(parseMD(alm.disco.a!).candado?.usuario).toBe('Ana');
    expect(alm.disco.b).toBe(antes.b); expect(alm.disco.c).toBe(antes.c);
    expect(new Set(alm.escrituras)).toEqual(new Set(['a']));
    expect([...editor.getSnapshot().tomados.keys()]).toEqual(['a']);
    expect(avisos.some(m => m.startsWith('Tomado «Alfa»'))).toBe(true);
    // la fusión que ven las vistas ya trae el cambio y conserva los ids
    expect(editor.getSnapshot().fusion.doc.actividades.find(a => a.id === id)!.estado).toBe('Backlog');
  });

  it('si falla el guardado de un proyecto (archivo borrado, volumen desmontado) se avisa con su nombre', async () => {
    const { alm, editor, avisos } = await armar();
    const [id] = ids(editor, 'a');
    editor.editar(cambiarEstados([id!], 'Backlog'));
    await editor.esperar();
    alm.escribir = async () => { throw new Error('El archivo del proyecto ya no existe'); };
    editor.editar(cambiarEstados([id!], 'Terminado'));
    await editor.esperar();
    expect(avisos.some(m => m.startsWith('«Alfa»: No se pudo guardar') && m.includes('ya no existe'))).toBe(true);
  });

  it('un cambio que no cambia nada no toma ni escribe', async () => {
    const { alm, editor } = await armar();
    editor.editar(d => d); editor.editar(d => ({ ...d, actividades: [...d.actividades] }));
    await editor.esperar();
    expect(alm.escrituras).toEqual([]); expect(editor.getSnapshot().tomados.size).toBe(0);
  });

  it('proyecto con candado vigente de otra persona: no se aplica y el aviso cuenta «Cambiadas N de M» con el motivo', async () => {
    const { alm, editor, avisos } = await armar();
    alm.disco.b = luis(alm.disco.b!);
    const a1 = ids(editor, 'a')[0]!, b1 = ids(editor, 'b')[0]!, b2 = ids(editor, 'b')[1]!;
    editor.editar(cambiarEstados([a1, b1, b2], 'Backlog'));
    await editor.esperar();
    expect(estadoDe(alm, 'a', 1)).toBe('Backlog');
    expect(parseMD(alm.disco.b!).candado?.usuario).toBe('Luis');
    expect(estadoDe(alm, 'b', 1)).toBe('Terminado');
    expect(alm.escrituras).not.toContain('b');
    const m = avisos.find(x => x.startsWith('Cambiadas'))!;
    expect(m).toMatch(/^Cambiadas 1 de 3 actividades\./); expect(m).toContain('«Beta»'); expect(m).toContain('lo está editando Luis');
    expect([...editor.getSnapshot().tomados.keys()]).toEqual(['a']);
  });

  it('sin permiso de escritura: no se aplica y queda marcado', async () => {
    const { alm, editor, avisos } = await armar();
    alm.permiso.a = false;
    editor.editar(cambiarEstados([ids(editor, 'a')[0]!], 'Backlog'));
    await editor.esperar();
    expect(alm.escrituras).toEqual([]);
    expect(avisos.some(m => m.includes('sin permiso de escritura'))).toBe(true);
    expect(editor.getSnapshot().sinPermiso.has('a')).toBe(true);
  });

  it('lote entre proyectos: cada archivo se guarda por separado', async () => {
    const { alm, editor, avisos } = await armar();
    editor.editar(cambiarEstados([ids(editor, 'a')[0]!, ids(editor, 'c')[0]!], 'Backlog'));
    await editor.esperar();
    expect(estadoDe(alm, 'a', 1)).toBe('Backlog'); expect(estadoDe(alm, 'c', 1)).toBe('Backlog'); expect(estadoDe(alm, 'b', 1)).toBe('Terminado');
    expect(new Set(alm.escrituras)).toEqual(new Set(['a', 'c']));
    expect(avisos.some(m => m.startsWith('Cambiadas'))).toBe(false);
  });

  it('conserva lo que otra persona escribió en el archivo antes de tomarlo (el store aún no lo había visto)', async () => {
    const { alm, editor } = await armar();
    const otro = parseMD(alm.disco.a!);
    alm.disco.a = toMD({ ...otro, actividades: otro.actividades.map(a => (a.id === 2 ? { ...a, actividad: 'Cambiada por otra persona' } : a)) });
    editor.editar(cambiarEstados([ids(editor, 'a')[0]!], 'Backlog'));
    await editor.esperar();
    const d = parseMD(alm.disco.a!);
    expect(d.actividades.find(a => a.id === 1)!.estado).toBe('Backlog');
    expect(d.actividades.find(a => a.id === 2)!.actividad).toBe('Cambiada por otra persona');
  });

  it('dos cambios seguidos en el mismo proyecto se conservan los dos', async () => {
    const { alm, editor } = await armar();
    const [i1, i2] = ids(editor, 'a');
    editor.editar(cambiarEstados([i1!], 'Backlog')); editor.editar(cambiarEstados([i2!], 'Backlog'));
    await editor.esperar();
    expect(estadoDe(alm, 'a', 1)).toBe('Backlog'); expect(estadoDe(alm, 'a', 2)).toBe('Backlog');
  });

  it('editarEn trabaja sobre el documento real del proyecto y lo toma', async () => {
    const { alm, editor } = await armar();
    expect(await editor.editarEn('c', d => ({ ...d, actividades: d.actividades.map(a => (a.id === 3 ? { ...a, actividad: 'Nuevo nombre' } : a)) }))).toBe(true);
    await editor.esperar();
    expect(parseMD(alm.disco.c!).actividades.find(a => a.id === 3)!.actividad).toBe('Nuevo nombre');
    expect(editor.docDe('c')!.actividades.find(a => a.id === 3)!.actividad).toBe('Nuevo nombre');
  });

  it('editarEn devuelve false y no escribe si otra persona tiene el proyecto (el formulario sigue abierto)', async () => {
    const { alm, store, editor, avisos } = await armar({ c: luis(md('Gamma')) });
    await store.refrescar();
    const antes = alm.disco.c;
    expect(await editor.editarEn('c', d => ({ ...d, actividades: d.actividades.map(a => (a.id === 3 ? { ...a, actividad: 'X' } : a)) }))).toBe(false);
    expect(alm.disco.c).toBe(antes);
    expect(avisos.some(m => m.includes('No se pudo cambiar «Gamma»'))).toBe(true);
  });
  it('editarSinTomar (notas) escribe sin dejar candado y respeta el de otra persona', async () => {
    const { alm, editor } = await armar();
    const nota = (d: Documento): Documento => ({ ...d, notas: [...d.notas, { act: 1, fecha: '2026-11-06T10:00:00.000Z', autor: 'Ana', texto: 'hola' }] });
    expect(await editor.editarSinTomar('a', nota, 'la nota')).toBe(true);
    const d = parseMD(alm.disco.a!);
    expect(d.notas.some(n => n.texto === 'hola')).toBe(true); expect(d.candado).toBeNull();
    expect(editor.getSnapshot().tomados.size).toBe(0);
    alm.disco.b = luis(alm.disco.b!);
    expect(await editor.editarSinTomar('b', nota, 'la nota')).toBe(false);
    expect(parseMD(alm.disco.b!).notas.some(n => n.texto === 'hola')).toBe(false);
  });

  describe('tiempo', () => {
    beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-11-06T09:00:00Z') }); });
    afterEach(() => { vi.useRealTimers(); });
    const paso = async (ms: number) => { await vi.advanceTimersByTimeAsync(ms); };

    it('se suelta solo a los 5 min sin cambios tuyos, con aviso, y el candado sale del archivo', async () => {
      const { alm, editor, avisos } = await armar();
      editor.editar(cambiarEstados([ids(editor, 'a')[0]!], 'Backlog'));
      await paso(0); await editor.esperar();
      expect(parseMD(alm.disco.a!).candado).not.toBeNull();
      await paso(INACTIVIDAD_SUELTA - 1000); await editor.esperar();
      expect(editor.getSnapshot().tomados.size).toBe(1);
      await paso(1000); await editor.esperar();
      expect(editor.getSnapshot().tomados.size).toBe(0);
      expect(parseMD(alm.disco.a!).candado).toBeNull();
      expect(estadoDe(alm, 'a', 1)).toBe('Backlog');
      expect(avisos.some(m => m.startsWith('Soltado «Alfa» por inactividad'))).toBe(true);
    });

    it('un cambio antes de los 5 min reinicia la cuenta (y los latidos no la reinician)', async () => {
      const { alm, editor } = await armar();
      const [i1, i2] = ids(editor, 'a');
      editor.editar(cambiarEstados([i1!], 'Backlog')); await paso(0); await editor.esperar();
      await paso(4 * 60e3);   // pasan varios latidos de 1 min
      editor.editar(cambiarEstados([i2!], 'Backlog')); await paso(0); await editor.esperar();
      await paso(4 * 60e3); await editor.esperar();
      expect(editor.getSnapshot().tomados.size).toBe(1);
      expect(parseMD(alm.disco.a!).candado).not.toBeNull();
      await paso(60e3 + 10); await editor.esperar();
      expect(editor.getSnapshot().tomados.size).toBe(0);
      expect(parseMD(alm.disco.a!).candado).toBeNull();
      expect(estadoDe(alm, 'a', 2)).toBe('Backlog');
    });

    it('al volver a cambiar algo se vuelve a tomar solo', async () => {
      const { alm, editor } = await armar();
      const [i1, i2] = ids(editor, 'a');
      editor.editar(cambiarEstados([i1!], 'Backlog')); await paso(0); await editor.esperar();
      await paso(INACTIVIDAD_SUELTA); await editor.esperar();
      expect(editor.getSnapshot().tomados.size).toBe(0);
      editor.editar(cambiarEstados([i2!], 'Backlog')); await paso(0); await editor.esperar();
      expect(editor.getSnapshot().tomados.size).toBe(1);
      expect(estadoDe(alm, 'a', 1)).toBe('Backlog'); expect(estadoDe(alm, 'a', 2)).toBe('Backlog');
    });
  });

  describe('deshacer y rehacer', () => {
    it('un solo historial en orden entre proyectos', async () => {
      const { alm, editor } = await armar();
      const a1 = ids(editor, 'a')[0]!, b1 = ids(editor, 'b')[0]!;
      editor.editar(cambiarEstados([a1], 'Backlog')); editor.editar(cambiarEstados([b1], 'Backlog'));
      await editor.esperar();
      expect(editor.getSnapshot().puedeDeshacer).toBe(true);
      editor.deshacer(); await editor.esperar();
      expect(estadoDe(alm, 'b', 1)).toBe('Terminado'); expect(estadoDe(alm, 'a', 1)).toBe('Backlog');
      editor.deshacer(); await editor.esperar();
      expect(estadoDe(alm, 'a', 1)).toBe('Terminado');
      expect(editor.getSnapshot().puedeDeshacer).toBe(false); expect(editor.getSnapshot().puedeRehacer).toBe(true);
      editor.rehacer(); await editor.esperar();
      expect(estadoDe(alm, 'a', 1)).toBe('Backlog'); expect(estadoDe(alm, 'b', 1)).toBe('Terminado');
      expect(editor.getSnapshot().fusion.doc.actividades.find(x => x.id === a1)!.estado).toBe('Backlog');
    });

    it('un lote entre proyectos se deshace de una vez', async () => {
      const { alm, editor } = await armar();
      editor.editar(cambiarEstados([ids(editor, 'a')[0]!, ids(editor, 'b')[0]!], 'Backlog')); await editor.esperar();
      editor.deshacer(); await editor.esperar();
      expect(estadoDe(alm, 'a', 1)).toBe('Terminado'); expect(estadoDe(alm, 'b', 1)).toBe('Terminado');
    });

    it('si el proyecto ya se soltó, avisa y no escribe sin candado', async () => {
      const { alm, editor, avisos } = await armar();
      editor.editar(cambiarEstados([ids(editor, 'a')[0]!], 'Backlog')); await editor.esperar();
      await editor.soltar('a');
      const n = alm.escrituras.length;
      editor.deshacer(); await editor.esperar();
      expect(alm.escrituras.length).toBe(n);
      expect(estadoDe(alm, 'a', 1)).toBe('Backlog');
      expect(avisos.some(m => m.startsWith('No se pudo deshacer en «Alfa»'))).toBe(true);
    });

    it('sin nada que deshacer avisa', async () => {
      const { editor, avisos } = await armar();
      editor.deshacer(); await editor.esperar();
      expect(avisos).toContain('No hay nada que deshacer');
    });
  });

  it('soltar y soltarTodos dejan el archivo libre y lo escrito intacto', async () => {
    const { alm, editor } = await armar();
    editor.editar(cambiarEstados([ids(editor, 'a')[0]!, ids(editor, 'b')[0]!], 'Backlog')); await editor.esperar();
    expect(editor.getSnapshot().tomados.size).toBe(2);
    await editor.soltar('a');
    expect(parseMD(alm.disco.a!).candado).toBeNull(); expect(parseMD(alm.disco.b!).candado).not.toBeNull();
    await editor.soltarTodos();
    expect(parseMD(alm.disco.b!).candado).toBeNull();
    expect(estadoDe(alm, 'b', 1)).toBe('Backlog');
    expect(editor.getSnapshot().tomados.size).toBe(0);
    // el store ya relee lo soltado: lo que ven las vistas no vuelve atrás
    expect(editor.getSnapshot().fusion.doc.actividades.find(x => x.id === ids(editor, 'a')[0])!.estado).toBe('Backlog');
  });

  it('tomar a mano avisa si lo tiene otra persona', async () => {
    const { alm, editor, avisos } = await armar();
    alm.disco.c = luis(alm.disco.c!);
    expect(await editor.tomar('c')).toBe(false);
    expect(avisos.some(m => m.includes('No se pudo tomar «Gamma»') && m.includes('Luis'))).toBe(true);
    expect(await editor.tomar('a')).toBe(true);
    expect(editor.tomado('a')).toBe(true);
  });

  it('contarCambios cuenta actividades distintas', () => {
    const d = parseMD(demo);
    expect(contarCambios(d, d)).toBe(0);
    expect(contarCambios(d, { ...d, actividades: d.actividades.map((a, i) => (i < 2 ? { ...a, prioridad: 'Baja' } : a)) })).toBe(2);
  });
});
