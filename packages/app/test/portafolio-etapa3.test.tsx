import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { candadoNuevo, parseMD, toMD, fusionar, combinarNovedades, foto, agregarNota, type Documento } from '@mdexa/core';
import type { AlmacenPortafolios, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { localEnMemoria } from '../src/almacenamiento/local';
import { StorePortafolios } from '../src/estado/portafolio';
import { EditorPortafolio } from '../src/estado/editorPortafolio';
import { NovedadesPortafolio } from '../src/estado/novedadesPortafolio';
import { DialogoAvisos } from '../src/componentes/DialogoAvisos';
import { DialogoBitacora } from '../src/componentes/DialogoBitacora';
import { DialogoProyecto } from '../src/componentes/portafolio/DialogoProyecto';
import { BarraMasiva } from '../src/componentes/BarraMasiva';
import { FormActividad } from '../src/componentes/FormActividad';
import { cambiarIdioma } from '../src/estado/idioma';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8');
const md = (nombre: string) => demo.replaceAll('Lanzamiento Portal de Clientes', nombre);
const sin = (h: string) => h.replaceAll('<!-- -->', '');
const orig = (id: string): Origen => ({ id, tipo: 'archivo', nombre: id });

/** Almacén falso con fallos a pedido: `fallar` lista los proyectos cuya escritura debe fallar */
function falso(disco: Record<string, string>) {
  let reloj = 1;
  const mod: Record<string, number> = Object.fromEntries(Object.keys(disco).map(k => [k, reloj]));
  const escrituras: string[] = [];
  const alm: AlmacenPortafolios & { disco: typeof disco; escrituras: string[]; fallar: Set<string> } = {
    disco, escrituras, fallar: new Set(),
    disponible: () => true,
    listar: async () => [{ id: 'p', nombre: 'P', origenes: Object.keys(disco).map(orig) } as Portafolio],
    guardar: async () => {}, agregarArchivos: async () => null, agregarCarpeta: async () => null, quitarOrigen: async () => {},
    leer: async id => ({ estado: 'ok', proyectos: [{ ref: id, origen: id, nombre: id + '.md', texto: disco[id]!, modificado: mod[id]! } as ProyectoLeido] }),
    modificados: async refs => Object.fromEntries(refs.map(r => [r, mod[r]!])),
    pedirPermiso: async () => true,
    releer: async ref => ({ ref, origen: ref, nombre: ref + '.md', texto: disco[ref]!, modificado: mod[ref]! }),
    escribir: async (ref, texto) => { if (alm.fallar.has(ref)) throw new Error('disco lleno'); disco[ref] = texto; mod[ref] = ++reloj; escrituras.push(ref); },
    permisoEscritura: async () => true,
  };
  return alm;
}
async function armar() {
  const alm = falso({ a: md('Alfa'), b: md('Beta') });
  const store = new StorePortafolios(alm);
  await store.iniciar();
  const avisos: string[] = [];
  const editor = new EditorPortafolio({ almacen: alm, store, usuario: () => 'Ana', ui: { confirmar: async () => true, avisar: m => { avisos.push(m); }, pedirUsuario: async () => 'Ana' } });
  return { alm, store, editor, avisos };
}
const acts = (alm: { disco: Record<string, string> }, ref: string) => parseMD(alm.disco[ref]!).actividades;
const idsDe = (e: EditorPortafolio, clave: string) => [...e.getSnapshot().fusion.origen].filter(([, v]) => v.clave === clave).map(([k, v]) => ({ k, id: v.id }));
const luis = (texto: string) => toMD({ ...parseMD(texto), candado: candadoNuevo(null, 'Luis') });

describe('mover actividades entre proyectos (EditorPortafolio)', () => {
  it('escribe el destino y borra del origen; ambos quedan tomados con su nota en la bitácora', async () => {
    const { alm, editor } = await armar();
    const a0 = acts(alm, 'a').length, b0 = acts(alm, 'b').length, id = 2;
    const nombre = acts(alm, 'a').find(x => x.id === id)!.actividad;
    const r = await editor.moverActividades('a', [id], 'b');
    await editor.esperar();
    expect(r).toMatchObject({ ok: true, movidas: 1, duplicadas: false });
    const A = parseMD(alm.disco.a!), B = parseMD(alm.disco.b!);
    expect(A.actividades.length).toBe(a0 - 1); expect(B.actividades.length).toBe(b0 + 1);
    expect(A.actividades.some(x => x.id === id)).toBe(false);
    const nueva = B.actividades.at(-1)!;
    expect(nueva.actividad).toBe(nombre); expect(nueva.id).toBeGreaterThan(Math.max(...acts(alm, 'b').slice(0, b0).map(x => x.id)));
    expect(nueva.depende).toEqual([]); expect(nueva.hito).toBeUndefined();
    expect(A.candado?.usuario).toBe('Ana'); expect(B.candado?.usuario).toBe('Ana');
    expect(A.bitacora.some(e => e.accion === 'movió' && e.detalle.includes('Beta'))).toBe(true);
    expect(B.bitacora.some(e => e.accion === 'movió' && e.detalle.includes('Alfa'))).toBe(true);
    expect([...editor.getSnapshot().tomados.keys()].sort()).toEqual(['a', 'b']);
  });

  it('con el destino editado por otra persona no se hace nada: ni se escribe ni se toma el origen', async () => {
    const { alm, store, editor, avisos } = await armar();
    alm.disco.b = luis(alm.disco.b!);
    await store.refrescar();
    const antesA = alm.disco.a, antesB = alm.disco.b;
    const r = await editor.moverActividades('a', [2], 'b');
    await editor.esperar();
    expect(r.ok).toBe(false);
    expect(alm.disco.a).toBe(antesA); expect(alm.disco.b).toBe(antesB); expect(alm.escrituras).toEqual([]);
    expect(editor.getSnapshot().tomados.size).toBe(0);
    expect(avisos.some(m => m.startsWith('No se movió nada') && m.includes('«Beta»') && m.includes('Luis'))).toBe(true);
  });

  it('si el candado ajeno apareció después de la última lectura, tampoco se mueve nada (el origen se suelta)', async () => {
    const { alm, editor } = await armar();
    alm.disco.b = luis(alm.disco.b!);
    const a0 = acts(alm, 'a').length;
    const r = await editor.moverActividades('a', [2], 'b');
    await editor.esperar();
    expect(r.ok).toBe(false);
    expect(parseMD(alm.disco.a!).actividades.length).toBe(a0); expect(parseMD(alm.disco.a!).candado).toBeNull();
    expect(parseMD(alm.disco.b!).candado?.usuario).toBe('Luis'); expect(parseMD(alm.disco.b!).actividades.length).toBe(parseMD(md('Beta')).actividades.length);
    expect(editor.getSnapshot().tomados.size).toBe(0);
  });

  it('con el origen editado por otra persona tampoco se hace nada', async () => {
    const { alm, editor } = await armar();
    alm.disco.a = luis(alm.disco.a!);
    const antes = { a: alm.disco.a, b: alm.disco.b };
    expect((await editor.moverActividades('a', [2], 'b')).ok).toBe(false);
    expect(alm.disco.a).toBe(antes.a); expect(alm.disco.b).toBe(antes.b);
  });

  it('las que tienen imágenes no se mueven y si no queda ninguna no se escribe nada', async () => {
    const { alm, editor } = await armar();
    const d = parseMD(alm.disco.a!);
    alm.disco.a = toMD({ ...d, imagenes: [{ act: 2, fecha: '2026-11-01T00:00:00Z', autor: 'x', nombre: 'n', archivo: 'a-imagenes/n.png' }] });
    const r = await editor.moverActividades('a', [2], 'b');
    expect(r.ok).toBe(false); expect(r.rechazadas).toHaveLength(1);
    expect(acts(alm, 'a').some(x => x.id === 2)).toBe(true);
    expect(acts(alm, 'b').length).toBe(parseMD(md('Beta')).actividades.length);
  });

  it('si falla escribir el destino, el origen no se toca y se avisa', async () => {
    const { alm, editor, avisos } = await armar();
    await editor.tomar('a'); await editor.tomar('b');
    const antesA = alm.disco.a, antesB = alm.disco.b;
    alm.fallar.add('b');
    const r = await editor.moverActividades('a', [2], 'b');
    await editor.esperar();
    expect(r.ok).toBe(false); expect(r.duplicadas).toBe(false);
    expect(alm.disco.a).toBe(antesA); expect(alm.disco.b).toBe(antesB);
    expect(acts(alm, 'a').some(x => x.id === 2)).toBe(true);
    expect(avisos.some(m => m.includes('El origen no se tocó'))).toBe(true);
  });

  it('si falla quitarla del origen, queda en los dos, con nota en el destino, y se avisa', async () => {
    const { alm, editor, avisos } = await armar();
    await editor.tomar('a'); await editor.tomar('b');
    alm.fallar.add('a');
    const r = await editor.moverActividades('a', [2], 'b');
    await editor.esperar();
    expect(r).toMatchObject({ ok: false, duplicadas: true, movidas: 1 });
    expect(acts(alm, 'a').some(x => x.id === 2)).toBe(true);
    const B = parseMD(alm.disco.b!);
    expect(B.actividades.length).toBe(parseMD(md('Beta')).actividades.length + 1);
    expect(B.bitacora.some(e => e.accion === 'movió')).toBe(true);
    expect(avisos.some(m => m.includes('quedan en los dos'))).toBe(true);
  });

  it('Ctrl+Z lo deshace completo (primero el origen, luego el destino) y Ctrl+Y lo rehace', async () => {
    const { alm, editor } = await armar();
    const a0 = acts(alm, 'a').length, b0 = acts(alm, 'b').length;
    await editor.moverActividades('a', [2], 'b'); await editor.esperar();
    expect(editor.getSnapshot().puedeDeshacer).toBe(true);
    editor.deshacer(); await editor.esperar();
    expect(acts(alm, 'a').length).toBe(a0); expect(acts(alm, 'b').length).toBe(b0);
    expect(acts(alm, 'a').some(x => x.id === 2)).toBe(true);
    editor.rehacer(); await editor.esperar();
    expect(acts(alm, 'a').length).toBe(a0 - 1); expect(acts(alm, 'b').length).toBe(b0 + 1);
  });

  it('si ya soltaste uno de los dos, no se deshace a medias', async () => {
    const { alm, editor, avisos } = await armar();
    await editor.moverActividades('a', [2], 'b'); await editor.esperar();
    await editor.soltar('b');
    const a1 = acts(alm, 'a').length, b1 = acts(alm, 'b').length;
    editor.deshacer(); await editor.esperar();
    expect(acts(alm, 'a').length).toBe(a1); expect(acts(alm, 'b').length).toBe(b1);
    expect(avisos.some(m => m.startsWith('No se pudo deshacer el movimiento entre proyectos'))).toBe(true);
  });
});

describe('novedades de todos los proyectos', () => {
  const docs = (n: string) => parseMD(md(n));
  it('la base es la de cada archivo (`visto|archivo`) y se comparte con la vista normal', async () => {
    const local = localEnMemoria(), cambios: string[] = [];
    const nv = new NovedadesPortafolio(local, r => cambios.push(r));
    const a = docs('Alfa'), b = docs('Beta');
    await nv.actualizar([{ ref: 'a', archivo: 'a.md', doc: a }, { ref: 'b', archivo: 'b.md', doc: b }], 'Ana');
    expect(nv.getSnapshot().total).toBe(0);                                        // primera vez: lo que hay es la base
    const guardado = await local.get<{ acts: unknown }>('visto|a.md');
    expect(guardado?.acts).toEqual(foto(a.actividades, a.hitos));
    // otra persona cambia Beta, agrega una nota y un aviso
    let b2: Documento = { ...b, actividades: b.actividades.map(x => (x.id === 2 ? { ...x, estado: 'Backlog' as const, terminada: '' } : x)) };
    b2 = agregarNota(b2, 3, 'Luis', 'hola @Ana', new Date('2026-12-01T10:00:00Z'));
    b2 = { ...b2, avisos: [{ id: 1, categoria: 'General', texto: 'Ojo', desde: '', hasta: '', autor: 'Luis', fecha: '2026-12-01T10:00:00Z', hecha: false }] };
    await nv.actualizar([{ ref: 'a', archivo: 'a.md', doc: a }, { ref: 'b', archivo: 'b.md', doc: b2 }], 'Ana');
    const s = nv.getSnapshot();
    expect(s.proyectos.find(x => x.ref === 'a')!.nov.total).toBe(0);
    expect(s.proyectos.find(x => x.ref === 'b')!.nov.total).toBeGreaterThanOrEqual(3);
    expect(s.avisos).toBe(1); expect(s.menciones).toBe(1);
    // junto con el fusionado, ids y negocios del Portafolio
    const f = fusionar([{ clave: 'a', nombre: 'Alfa', doc: a }, { clave: 'b', nombre: 'Beta', doc: b2 }]);
    const c = combinarNovedades(s.proyectos.map(x => ({ clave: x.ref, nov: x.nov, vistoFecha: x.vistoFecha })), f);
    expect(c.nov.total).toBe(s.total);
    expect(c.nov.avisos[0]!.texto).toBe('Ojo');
    // marcar una actividad como vista sólo afecta a su proyecto
    await nv.marcarVisto('b', 2);
    expect(nv.getSnapshot().proyectos.find(x => x.ref === 'b')!.nov.cambios).toHaveLength(0);
    expect(cambios).toContain('b');
    // marcar los avisos y las notas
    await nv.marcarAvisosVistos();
    expect(nv.getSnapshot().avisos).toBe(0);
    await nv.marcarNotasVistas('b', s.proyectos.find(x => x.ref === 'b')!.nov.notas);
    expect(nv.getSnapshot().menciones).toBe(0);
    // todo visto
    await nv.marcarTodo();
    expect(nv.getSnapshot().total).toBe(0);
    // el registro guardado lo entiende la Sesion: tiene `acts`, `notas` y `avisos`
    const reg = await local.get<{ acts: object; notas: string[]; avisos: string[] }>('visto|b.md');
    expect(reg!.notas.length).toBe(b2.notas.length); expect(reg!.avisos).toHaveLength(1);
  });
  it('lo propio no cuenta como novedad', async () => {
    const nv = new NovedadesPortafolio(localEnMemoria());
    const a = docs('Alfa');
    await nv.actualizar([{ ref: 'a', archivo: 'a.md', doc: a }], 'Ana');
    const a2 = agregarNota(a, 3, 'Ana', 'mi nota', new Date('2026-12-01T10:00:00Z'));
    await nv.actualizar([{ ref: 'a', archivo: 'a.md', doc: a2 }], 'Ana');
    expect(nv.getSnapshot().total).toBe(0);
  });
});

describe('pantallas del Portafolio (etapa 3)', () => {
  const a = parseMD(md('Alfa')), b = parseMD(md('Beta'));
  const conAviso = (d: Documento, t: string): Documento => ({ ...d, avisos: [{ id: 1, categoria: 'Vacaciones', texto: t, desde: '', hasta: '', autor: 'Ana', fecha: '2026-12-01T10:00:00Z', hecha: false }] });
  const f = fusionar([{ clave: 'a', nombre: 'Alfa', doc: conAviso(a, 'Equipo fuera') }, { clave: 'b', nombre: 'Beta', doc: conAviso(b, 'Guardia fin de semana') }]);
  const nada = () => {};

  it('avisos: agrupados por proyecto, con selector de proyecto al crear', () => {
    const h = sin(renderToStaticMarkup(<DialogoAvisos doc={f.doc} usuario="Ana" hoy="2026-12-02" escritura={{ ok: true, msg: '' }} nuevos={new Set()}
      portafolio={{ proyectos: [...f.nombres].map(([clave, nombre]) => ({ clave, nombre })), de: id => f.origenAviso.get(id)?.clave ?? '', puede: () => true }}
      onGuardar={async () => true} onMarcar={nada} onBorrar={nada} onCerrar={nada} />));
    expect(h).toContain('pf-av-proy'); expect(h.indexOf('Alfa')).toBeLessThan(h.indexOf('Equipo fuera')); expect(h.indexOf('Equipo fuera')).toBeLessThan(h.indexOf('Beta'));
    expect(h.indexOf('Beta')).toBeLessThan(h.indexOf('Guardia fin de semana'));
    expect((h.match(/class="pf-av-proy"/g) || []).length).toBe(2);
  });
  it('avisos sin Portafolio: igual que antes (sin encabezados de proyecto)', () => {
    const h = sin(renderToStaticMarkup(<DialogoAvisos doc={conAviso(a, 'Equipo fuera')} usuario="Ana" hoy="2026-12-02" escritura={{ ok: true, msg: '' }} nuevos={new Set()} onGuardar={async () => true} onMarcar={nada} onBorrar={nada} onCerrar={nada} />));
    expect(h).not.toContain('pf-av-proy'); expect(h).toContain('Equipo fuera');
  });
  it('bitácora combinada: filtro por proyecto y el proyecto en los renglones sin actividad', () => {
    const h = sin(renderToStaticMarkup(<DialogoBitacora doc={f.doc} act={null} onIr={nada} onCerrar={nada} />));
    expect(h).toContain('Todos los proyectos'); expect(h).toContain('<option>Alfa</option>'); expect(h).toContain('<option>Beta</option>');
    const sinPf = sin(renderToStaticMarkup(<DialogoBitacora doc={a} act={null} onIr={nada} onCerrar={nada} />));
    expect(sinPf).not.toContain('Todos los proyectos');
  });
  it('el diálogo de proyecto sirve para otras acciones (título, texto y botón propios)', () => {
    const h = sin(renderToStaticMarkup(<DialogoProyecto inicial="" textos={{ icono: 'portafolio', titulo: 'Mover a proyecto…', texto: 'texto propio', boton: 'Seguir' }}
      opciones={[{ ref: 'a', nombre: 'Alfa', ocupado: '' }, { ref: 'b', nombre: 'Beta', ocupado: 'Luis' }]} onElegir={nada} onCerrar={nada} />));
    expect(h).toContain('Mover a proyecto…'); expect(h).toContain('texto propio'); expect(h).toContain('Seguir'); expect(h).toContain('Beta (lo edita Luis)');
    const normal = sin(renderToStaticMarkup(<DialogoProyecto inicial="" opciones={[{ ref: 'a', nombre: 'Alfa', ocupado: '' }]} onElegir={nada} onCerrar={nada} />));
    expect(normal).toContain('Nueva actividad'); expect(normal).toContain('Continuar');
  });
  it('la barra de selección sólo ofrece «Mover a proyecto…» en el Portafolio', () => {
    const acc = { menu: nada, etiquetas: nada, favoritas: nada, eliminar: nada, todas: nada, limpiar: nada };
    const p = (mover?: () => void) => sin(renderToStaticMarkup(<BarraMasiva n={2} todasFav={false} nVisibles={5} hayMasVisibles abierto={null} acc={{ ...acc, mover }} />));
    expect(p(nada)).toContain('Mover a proyecto…'); expect(p()).not.toContain('Mover a proyecto…');
  });
  it('el formulario de la actividad sólo ofrece dependencias del mismo proyecto, y muestra «Mover» e imágenes no disponibles', () => {
    // el formulario trabaja con el documento REAL del proyecto: sólo sus actividades pueden ser antecesoras
    const h = sin(renderToStaticMarkup(<FormActividad doc={b} id={2} onCerrar={nada} onGuardar={nada} onEliminar={nada} onNotas={nada} onImagenes={nada} onHistorial={nada}
      onMover={nada} sinImagenes="No hay imágenes aquí" />));
    const opciones = [...h.matchAll(/<option value="#(\d+) ([^"]*)"/g)].map(m => m[2]);
    const propias = b.actividades.filter(x => x.id !== 2 && !b.actividades.find(y => y.id === 2)!.depende.includes(x.id));
    expect(opciones.length).toBe(propias.length);
    expect(h).toContain('Mover a proyecto…'); expect(h).toContain('title="No hay imágenes aquí"');
    const normal = sin(renderToStaticMarkup(<FormActividad doc={b} id={2} onCerrar={nada} onGuardar={nada} onEliminar={nada} onNotas={nada} onImagenes={nada} onHistorial={nada} />));
    expect(normal).not.toContain('Mover a proyecto…');
  });
  it('en inglés se traduce lo nuevo', () => {
    cambiarIdioma('en');
    try {
      const h = sin(renderToStaticMarkup(<BarraMasiva n={1} todasFav={false} nVisibles={1} hayMasVisibles={false} abierto={null} acc={{ menu: nada, etiquetas: nada, favoritas: nada, eliminar: nada, todas: nada, limpiar: nada, mover: nada }} />));
      expect(h).toContain('Move to project…');
      const g = sin(renderToStaticMarkup(<DialogoBitacora doc={f.doc} act={null} onIr={nada} onCerrar={nada} />));
      expect(g).toContain('All projects');
    } finally { cambiarIdioma('es'); }
  });
});
