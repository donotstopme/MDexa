import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { coloresEfectivos, esArchivoMDexa, huellaTexto, leerDefinicion, serializarDefinicion, SUFIJO_DEFINICION } from '@mdexa/core';
import type { AlmacenCompartido, AlmacenPortafolios, Origen, Portafolio, ProyectoLeido } from '../src/almacenamiento/portafolios';
import { StorePortafolios } from '../src/estado/portafolio';

const demo = readFileSync(new URL('../../core/test/fixtures/demo.md', import.meta.url), 'utf8');
const md = (nombre: string) => demo.replaceAll('Lanzamiento Portal de Clientes', nombre);
const defK = (w: { archivos: Map<string, unknown> }) => [...w.archivos.keys()].find(k => k.endsWith(SUFIJO_DEFINICION))!;

/** «Disco compartido» que ven todas las personas: ruta -> contenido */
function mundo() {
  const m = {
    archivos: new Map<string, { texto: string; mod: number }>(), reloj: 1000, escribible: true, trasLeer: null as null | (() => void), escrituras: 0,
    poner(ruta: string, texto: string) { m.archivos.set(ruta, { texto, mod: ++m.reloj }); },
  };
  return m;
}
type Mundo = ReturnType<typeof mundo>;

/** Una persona: su registro propio de orígenes (id -> ruta) sobre el disco compartido */
function persona(nombre: string, w: Mundo, guardados: Portafolio[] = []) {
  const reg: Record<string, { tipo: 'archivo' | 'carpeta'; ruta: string }> = {};
  const idDe = (tipo: 'archivo' | 'carpeta', ruta: string): Origen => { const id = Object.keys(reg).find(k => reg[k]!.ruta === ruta && reg[k]!.tipo === tipo) ?? `${nombre}:${tipo[0]}:${ruta}`; reg[id] = { tipo, ruta }; return { id, tipo, nombre: ruta.split('/').pop()! }; };
  const hijos = (dir: string) => [...w.archivos.keys()].filter(r => r.startsWith(dir + '/') && !r.slice(dir.length + 1).includes('/') && /\.md$/i.test(r));
  const proy = (id: string, ref: string, ruta: string): ProyectoLeido => ({ ref, origen: id, nombre: ruta.split('/').pop()!, texto: w.archivos.get(ruta)!.texto, modificado: w.archivos.get(ruta)!.mod });
  const comp: AlmacenCompartido = {
    async elegirCarpeta() { const o = idDe('carpeta', 'Equipo'); return { dir: o.id, nombre: 'Equipo', definiciones: [...w.archivos.keys()].filter(r => r.startsWith('Equipo/') && r.endsWith(SUFIJO_DEFINICION)).map(r => r.slice(7)) }; },
    async definiciones() { return []; },
    async leerDefinicion(dir, archivo) {
      const r = `${reg[dir]!.ruta}/${archivo}`, f = w.archivos.get(r);
      if (!f) return { estado: 'falta' };
      const salida = { estado: 'ok' as const, texto: f.texto, hash: huellaTexto(f.texto), modificado: f.mod, tamano: f.texto.length };
      const h = w.trasLeer; w.trasLeer = null; h?.();
      return salida;
    },
    async sondear(dir, archivo) { return w.archivos.get(`${reg[dir]!.ruta}/${archivo}`)?.mod ?? null; },
    async resolver(dir, tipo, ruta) {
      const base = reg[dir]!.ruta, r = ruta === '.' ? base : `${base}/${ruta}`;
      if (tipo === 'archivo' ? !w.archivos.has(r) : !(ruta === '.' || [...w.archivos.keys()].some(k => k.startsWith(r + '/')))) return null;
      return idDe(tipo, r);
    },
    async rutaRelativa(dir, id) { const o = reg[id], base = reg[dir]!.ruta; if (!o) return null; if (o.ruta === base) return o.tipo === 'carpeta' ? '.' : null; return o.ruta.startsWith(base + '/') ? o.ruta.slice(base.length + 1) : null; },
    async escribirDefinicion(dir, archivo, texto, esperado) {
      if (!w.escribible) return { ok: false, motivo: 'permiso' };
      const r = `${reg[dir]!.ruta}/${archivo}`, f = w.archivos.get(r);
      if (esperado === null) { if (f) return { ok: false, motivo: 'existe' }; }
      else if (!f || huellaTexto(f.texto) !== esperado) return { ok: false, motivo: 'cambio' };
      w.escrituras++; w.poner(r, texto);
      return { ok: true, hash: huellaTexto(texto), modificado: w.archivos.get(r)!.mod };
    },
    async puedeEscribir() { return w.escribible; },
    async pedirPermiso() { return true; },
  };
  const alm: AlmacenPortafolios & { guardados: Portafolio[]; ofrecer: Origen[] | null } = {
    compartido: comp, guardados, ofrecer: null,
    disponible: () => true, listar: async () => alm.guardados, guardar: async ps => { alm.guardados = ps; },
    agregarArchivos: async () => alm.ofrecer, agregarCarpeta: async () => alm.ofrecer?.[0] ?? null,
    quitarOrigen: async id => { delete reg[id]; },
    async leer(id) {
      const o = reg[id]; if (!o) return { estado: 'falta', proyectos: [] };
      if (o.tipo === 'archivo') return w.archivos.has(o.ruta) ? { estado: 'ok', proyectos: [proy(id, id, o.ruta)] } : { estado: 'falta', proyectos: [] };
      return { estado: 'ok', proyectos: hijos(o.ruta).map(r => proy(id, `${id}/${r.split('/').pop()}`, r)) };
    },
    async modificados(refs) { const r: Record<string, number> = {}; for (const ref of refs) { const id = ref.split('/')[0]!, o = reg[id]; const ruta = o?.tipo === 'archivo' ? o.ruta : o ? `${o.ruta}/${ref.split('/')[1]}` : ''; const f = w.archivos.get(ruta); if (f) r[ref] = f.mod; } return r; },
    pedirPermiso: async () => true, releer: async () => null, escribir: async () => { /* no se usa */ }, permisoEscritura: async () => true,
  };
  const store = new StorePortafolios(alm, () => w.reloj);
  return { store, alm, comp, idDe, reg };
}

const preparar = () => {
  const w = mundo();
  w.poner('Equipo/Ventas/alfa.md', md('Alfa'));
  w.poner('Equipo/Ventas/beta.md', md('Beta'));
  w.poner('Equipo/Ops/gamma.md', md('Gamma'));
  w.poner('Fuera/otro.md', md('Otro'));
  return w;
};
/** La persona A arma un portafolio con tres proyectos en dos subcarpetas y lo publica */
async function publicada(w: Mundo) {
  const A = persona('A', w);
  await A.store.iniciar();
  await A.store.crear('Proyectos 2026');
  A.alm.ofrecer = [A.idDe('archivo', 'Equipo/Ventas/alfa.md'), A.idDe('archivo', 'Equipo/Ventas/beta.md')];
  await A.store.agregarArchivos();
  A.alm.ofrecer = [A.idDe('carpeta', 'Equipo/Ops')];
  await A.store.agregarCarpeta();
  const r = await A.store.publicar();
  return { A, r };
}

describe('portafolio compartido vivo (store)', () => {
  it('publica con rutas relativas, sin rutas absolutas ni nombres de persona, y enlaza el portafolio', async () => {
    const w = preparar();
    const { A, r } = await publicada(w);
    expect(r.ok).toBe(true);
    const texto = w.archivos.get(defK(w))!.texto;
    const d = leerDefinicion(texto);
    expect(d.ok && d.definicion.origenes.map(o => o.ruta).sort()).toEqual(['Ops', 'Ventas/alfa.md', 'Ventas/beta.md']);
    expect(texto).not.toMatch(/Equipo\/|\.\.|"A:/);
    const p = A.store.activo!;
    expect(p.compartido?.archivo).toBe(defK(w).replace('Equipo/', ''));
    expect(p.origenes.every(o => o.rutaRel)).toBe(true);
  });

  it('la definición no se confunde con un proyecto', () => {
    expect(esArchivoMDexa(serializarDefinicion({ nombre: 'X', revision: 1, origenes: [] }))).toBe(false);
  });

  it('otra persona la abre una vez y ve todo sin reconectar nada', async () => {
    const w = preparar(); await publicada(w);
    const B = persona('B', w);
    await B.store.iniciar();
    const r = await B.store.abrirCompartido();
    expect(r.ok).toBe(true);
    const e = B.store.getSnapshot();
    expect(e.proyectos.map(p => p.nombre).sort()).toEqual(['Alfa', 'Beta', 'Gamma']);
    expect(e.origenes.every(o => o.estado === 'ok')).toBe(true);
    expect(B.store.activo?.nombre).toBe('Proyectos 2026');
    expect(e.compartidos[B.store.activo!.id]).toMatchObject({ estado: 'ok', soloLectura: false });
    expect((await B.store.abrirCompartido()).ok).toBe(true);   // abrirlo otra vez no lo duplica
    expect(B.store.getSnapshot().portafolios.length).toBe(1);
  });

  it('vivo: lo que agrega A lo ve B en el siguiente auto-refresco (no antes de que cambie)', async () => {
    const w = preparar(); const { A } = await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    w.poner('Equipo/Ventas/delta.md', md('Delta'));
    A.alm.ofrecer = [A.idDe('archivo', 'Equipo/Ventas/delta.md')];
    await A.store.agregarArchivos();
    expect(A.store.tomarAviso()).toBe('');
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().proyectos.map(p => p.nombre).sort()).toEqual(['Alfa', 'Beta', 'Delta', 'Gamma']);
    // quitar y renombrar también viajan
    await A.store.quitarOrigen(A.store.activo!.origenes.find(o => o.nombre === 'beta.md')!.id);
    await A.store.renombrar(A.store.activo!.id, 'Portafolio 2026');
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().proyectos.map(p => p.nombre).sort()).toEqual(['Alfa', 'Delta', 'Gamma']);
    expect(B.store.activo?.nombre).toBe('Portafolio 2026');
  });

  it('dos ediciones seguidas sin haberse sincronizado se unen: nada se pierde', async () => {
    const w = preparar(); const { A } = await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    w.poner('Equipo/Ventas/delta.md', md('Delta')); w.poner('Equipo/Ventas/eps.md', md('Epsilon'));
    B.alm.ofrecer = [B.idDe('archivo', 'Equipo/Ventas/eps.md')];
    A.alm.ofrecer = [A.idDe('archivo', 'Equipo/Ventas/delta.md')];
    await B.store.agregarArchivos();   // cada una parte de lo que leyó antes del cambio de la otra
    await A.store.agregarArchivos();
    await A.store.refrescarCambios(); await B.store.refrescarCambios();
    const nombres = (s: StorePortafolios) => s.getSnapshot().proyectos.map(p => p.nombre).sort();
    expect(nombres(A.store)).toEqual(['Alfa', 'Beta', 'Delta', 'Epsilon', 'Gamma']);
    expect(nombres(B.store)).toEqual(nombres(A.store));
  });

  it('escritura simultánea real: si la definición cambia entre la lectura y la escritura, se relee y se une', async () => {
    const w = preparar(); const { A } = await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    w.poner('Equipo/Ventas/delta.md', md('Delta')); w.poner('Equipo/Ventas/eps.md', md('Epsilon'));
    B.alm.ofrecer = [B.idDe('archivo', 'Equipo/Ventas/eps.md')];
    A.alm.ofrecer = [A.idDe('archivo', 'Equipo/Ventas/delta.md')];
    // justo después de que A lea la definición, B la cambia
    w.trasLeer = () => { w.trasLeer = null; void B.store.agregarArchivos(); };
    const antes = w.escrituras;
    await A.store.agregarArchivos();
    await new Promise(r => setTimeout(r, 20));
    await A.store.refrescarCambios(); await B.store.refrescarCambios();
    const nombres = (s: StorePortafolios) => s.getSnapshot().proyectos.map(p => p.nombre).sort();
    expect(nombres(A.store)).toEqual(['Alfa', 'Beta', 'Delta', 'Epsilon', 'Gamma']);
    expect(nombres(B.store)).toEqual(nombres(A.store));
    expect(w.escrituras - antes).toBeGreaterThanOrEqual(2);
  });

  it('sin permiso de escritura se puede ver pero no editar, con aviso, y la definición no cambia', async () => {
    const w = preparar(); await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    w.escribible = false;
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().compartidos[B.store.activo!.id]!.soloLectura).toBe(true);
    const antes = w.archivos.get(defK(w))!.texto;
    w.poner('Equipo/Ventas/delta.md', md('Delta'));
    B.alm.ofrecer = [B.idDe('archivo', 'Equipo/Ventas/delta.md')];
    await B.store.agregarArchivos();
    expect(B.store.tomarAviso()).toMatch(/permiso/);
    expect(w.archivos.get(defK(w))!.texto).toBe(antes);
    expect(B.store.getSnapshot().proyectos.length).toBe(3);
    const r = await B.store.renombrar(B.store.activo!.id, 'Otro');
    expect(r && (r as { ok: boolean }).ok).toBe(false);
    expect(B.store.activo?.nombre).toBe('Proyectos 2026');
  });

  it('orígenes fuera de la carpeta: no se publican; se puede dejarlos fuera y quedan sólo para quien los tiene', async () => {
    const w = preparar();
    const A = persona('A', w); await A.store.iniciar(); await A.store.crear('Mixto');
    A.alm.ofrecer = [A.idDe('archivo', 'Equipo/Ventas/alfa.md'), A.idDe('archivo', 'Fuera/otro.md')];
    await A.store.agregarArchivos();
    const r1 = await A.store.publicar();
    expect(r1.ok).toBe(false);
    expect(!r1.ok && r1.fuera).toEqual(['otro.md']);
    expect([...w.archivos.keys()].some(k => k.endsWith(SUFIJO_DEFINICION))).toBe(false);
    const r2 = await A.store.publicar({ carpeta: !r1.ok ? r1.carpeta : undefined, dejarFuera: true });
    expect(r2.ok).toBe(true);
    const def = leerDefinicion(w.archivos.get(defK(w))!.texto);
    expect(def.ok && def.definicion.origenes.map(o => o.ruta)).toEqual(['Ventas/alfa.md']);
    expect(A.store.activo!.origenes.map(o => o.nombre).sort()).toEqual(['alfa.md', 'otro.md']);   // el de fuera sigue en su equipo
    // agregar otro de fuera después: queda local con aviso
    w.poner('Fuera/dos.md', md('Dos'));
    A.alm.ofrecer = [A.idDe('archivo', 'Fuera/dos.md')];
    await A.store.agregarArchivos();
    expect(A.store.tomarAviso()).toMatch(/fuera de la carpeta compartida/);
  });

  it('una carpeta sin ningún proyecto del portafolio no se publica', async () => {
    const w = preparar();
    const A = persona('A', w); await A.store.iniciar(); await A.store.crear('X');
    A.alm.ofrecer = [A.idDe('archivo', 'Fuera/otro.md')];
    await A.store.agregarArchivos();
    const r = await A.store.publicar({ dejarFuera: true });
    expect(r.ok).toBe(false);
  });

  it('no pisa una definición existente al publicar', async () => {
    const w = preparar(); await publicada(w);
    const A2 = persona('A2', w); await A2.store.iniciar(); await A2.store.crear('Proyectos 2026');
    A2.alm.ofrecer = [A2.idDe('archivo', 'Equipo/Ventas/alfa.md')];
    await A2.store.agregarArchivos();
    const antes = w.archivos.get(defK(w))!.texto;
    const r = await A2.store.publicar();
    expect(r.ok).toBe(false);
    expect(w.archivos.get(defK(w))!.texto).toBe(antes);
  });

  it('un archivo dañado o de versión futura se rechaza con mensaje y se conserva lo último bueno', async () => {
    const w = preparar(); await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    const id = B.store.activo!.id;
    w.poner(defK(w), '{ esto no es json');
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().compartidos[id]!.estado).toBe('invalido');
    expect(B.store.getSnapshot().compartidos[id]!.aviso.length).toBeGreaterThan(5);
    expect(B.store.getSnapshot().proyectos.length).toBe(3);
    const bueno = JSON.parse(serializarDefinicion({ nombre: 'Z', revision: 5, origenes: [] }));
    w.poner(defK(w), JSON.stringify({ ...bueno, version: 99 }));
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().compartidos[id]!.estado).toBe('invalido');
    expect(B.store.activo?.nombre).toBe('Proyectos 2026');
    // abrir uno dañado desde cero
    const C = persona('C', w); await C.store.iniciar();
    const r = await C.store.abrirCompartido();
    expect(r.ok).toBe(false); expect(r.aviso).toBeTruthy();
    expect(C.store.getSnapshot().portafolios.length).toBe(0);
  });

  it('definición que falta: aviso claro, sin tumbar lo demás; al volver, se recupera', async () => {
    const w = preparar(); await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    const id = B.store.activo!.id, clave = defK(w), texto = w.archivos.get(clave)!.texto;
    w.archivos.delete(clave);
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().compartidos[id]!.estado).toBe('falta');
    expect(B.store.getSnapshot().compartidos[id]!.aviso).toMatch(/No se encuentra/);
    expect(B.store.getSnapshot().proyectos.length).toBe(3);
    w.poner(clave, texto);
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().compartidos[id]!.estado).toBe('ok');
  });

  it('un origen que no existe en esta computadora sale «falta» y se resuelve solo cuando aparece', async () => {
    const w = preparar(); const { A } = await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    A.alm.ofrecer = [A.idDe('archivo', 'Equipo/Ventas/delta.md')];
    w.poner('Equipo/Ventas/delta.md', md('Delta'));
    // A lo agrega a la definición y luego el archivo desaparece para B (aún no sincronizó su carpeta)
    await A.store.agregarArchivos();
    const guardado = w.archivos.get('Equipo/Ventas/delta.md')!; w.archivos.delete('Equipo/Ventas/delta.md');
    await B.store.refrescarCambios();
    const o = B.store.getSnapshot().origenes.find(x => x.origen.nombre === 'delta.md');
    expect(o?.estado).toBe('falta');
    expect(B.store.getSnapshot().proyectos.length).toBe(3);
    w.archivos.set('Equipo/Ventas/delta.md', guardado);
    await B.store.refrescarCambios();
    expect(B.store.getSnapshot().origenes.find(x => x.origen.nombre === 'delta.md')?.estado).toBe('ok');
    expect(B.store.getSnapshot().proyectos.length).toBe(4);
  });

  it('colores: el equipo sugiere, la persona manda; archivados siguen siendo locales', async () => {
    const w = preparar(); const { A } = await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    const refA = A.store.activo!.origenes.find(o => o.nombre === 'alfa.md')!.id;
    const r = await A.store.colorearEquipo(refA, 3);
    expect(r.ok).toBe(true);
    await B.store.refrescarCambios();
    const pb = B.store.activo!, refB = pb.origenes.find(o => o.nombre === 'alfa.md')!.id;
    expect(pb.coloresEquipo?.[refB]).toBe(3);
    expect(coloresEfectivos(pb.coloresEquipo, pb.colores)[refB]).toBe(3);
    await B.store.colorear(refB, 5);
    expect(coloresEfectivos(B.store.activo!.coloresEquipo, B.store.activo!.colores)[refB]).toBe(5);
    expect(leerDefinicion(w.archivos.get(defK(w))!.texto)).toMatchObject({ ok: true });
    expect(w.archivos.get(defK(w))!.texto).not.toContain('"5"');
    await B.store.archivar(refB, true);
    await A.store.refrescarCambios();
    expect(A.store.getSnapshot().proyectos.map(p => p.nombre)).toContain('Alfa');   // lo archivado de B no viaja
    expect(w.archivos.get(defK(w))!.texto).not.toMatch(/archivad/i);
  });

  it('desvincular: queda local con lo que tenía, sin tocar la definición; importar «reemplazar» también suelta el vínculo', async () => {
    const w = preparar(); const { A } = await publicada(w);
    await A.store.colorearEquipo(A.store.activo!.origenes.find(o => o.nombre === 'alfa.md')!.id, 2);
    const antes = w.archivos.get(defK(w))!.texto;
    const id = A.store.activo!.id;
    await A.store.desvincular(id);
    const p = A.store.activo!;
    expect(p.compartido).toBeUndefined(); expect(p.coloresEquipo).toBeUndefined();
    expect(p.origenes.length).toBe(3); expect(p.origenes.every(o => !o.rutaRel)).toBe(true);
    expect(Object.values(p.colores ?? {})).toContain(2);
    expect(A.store.getSnapshot().proyectos.length).toBe(3);
    expect(w.archivos.get(defK(w))!.texto).toBe(antes);
    // ya local: editar no escribe en la definición
    await A.store.renombrar(id, 'Mío');
    expect(w.archivos.get(defK(w))!.texto).toBe(antes);

    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    expect(B.store.activo?.compartido).toBeDefined();
    await B.store.importar({ nombre: 'Importado', origenes: [{ tipo: 'archivo', nombre: 'x.md' }] } as never, { tipo: 'reemplazar', id: B.store.activo!.id });
    expect(B.store.activo?.compartido).toBeUndefined();
    expect(B.store.activo?.coloresEquipo).toBeUndefined();
    expect(B.store.getSnapshot().compartidos[B.store.activo!.id]).toBeUndefined();
  });

  it('eliminar un portafolio compartido no toca la definición ni los archivos', async () => {
    const w = preparar(); await publicada(w);
    const B = persona('B', w); await B.store.iniciar(); await B.store.abrirCompartido();
    const antes = [...w.archivos.keys()].sort();
    await B.store.eliminar(B.store.activo!.id);
    expect([...w.archivos.keys()].sort()).toEqual(antes);
    expect(B.store.getSnapshot().portafolios.length).toBe(0);
  });
});
