import type { Actividad, Documento, EntradaBit, Hito, Imagen, Nota } from './tipos';
import { SEPARADOR_PORTAFOLIO } from './portafolio-nombres';
import type { Fusion } from './portafolio';
import { siguienteIdHito } from './hitos';
import { siguienteId } from './utilidades';

/* ============ Portafolio: aplicar a cada proyecto lo que se editó en la vista combinada ============ */

const J = (x: unknown): string => JSON.stringify(x === undefined ? null : x);
const igual = (a: unknown, b: unknown): boolean => a === b || J(a) === J(b);

/** Quita el prefijo `Proyecto › ` de un negocio fusionado; null si no es de ese proyecto */
function sinPrefijo(nombre: string, n: string): string | null {
  if (n === nombre) return '';
  return n.startsWith(nombre + SEPARADOR_PORTAFOLIO) ? n.slice(nombre.length + SEPARADOR_PORTAFOLIO.length) : null;
}

/** Claves de los proyectos a los que pertenecen esas actividades fusionadas */
export function proyectosAfectados(fusion: Fusion, ids: Iterable<number>): string[] {
  const r = new Set<string>();
  for (const id of ids) { const o = fusion.origen.get(id); if (o) r.add(o.clave); }
  return [...r];
}

/** El documento fusionado reducido a UN proyecto (ids fusionados). Es el `antes` de `aplicarCambioFusion`. */
export function restringir(fusion: Fusion, clave: string): Documento {
  const d = fusion.doc;
  const ids = new Set<number>(), hs = new Set<number>();
  for (const [k, v] of fusion.origen) if (v.clave === clave) ids.add(k);
  for (const [k, v] of fusion.origenHito) if (v.clave === clave) hs.add(k);
  return {
    ...d,
    actividades: d.actividades.filter(a => ids.has(a.id)).map(a => ({ ...a, depende: a.depende.filter(x => ids.has(x)) })),
    hitos: d.hitos.filter(h => hs.has(h.id)).map(h => { const real = fusion.nombreHitoReal?.get(h.id); const x = real === undefined ? h : { ...h, nombre: real }; return x.depende ? { ...x, depende: x.depende.filter(y => hs.has(y)) } : x; }),
    notas: d.notas.filter(n => ids.has(n.act)),
    imagenes: d.imagenes.filter(n => ids.has(n.act)),
    ...(d.coloresNeg ? { coloresNeg: Object.fromEntries(Object.entries(d.coloresNeg).filter(([k]) => sinPrefijo(fusion.nombres.get(clave) ?? '', k) !== null)) } : {}),
  };
}

/** Comparación barata: ¿difiere algo de lo que se puede escribir? (actividades, hitos, notas, imágenes, bitácora, colores) */
export function hayCambios(antes: Documento, despues: Documento): boolean {
  if (antes === despues) return false;
  const lista = <T>(a: T[], b: T[]) => a !== b && (a.length !== b.length || a.some((x, i) => x !== b[i] && J(x) !== J(b[i])));
  return lista(antes.actividades, despues.actividades) || lista(antes.hitos, despues.hitos) || lista(antes.notas, despues.notas)
    || lista(antes.imagenes, despues.imagenes) || antes.bitacora.length !== despues.bitacora.length || !igual(antes.coloresEtq, despues.coloresEtq) || !igual(antes.coloresNeg || {}, despues.coloresNeg || {});
}

const conteo = <T>(xs: T[]): Map<string, { n: number; x: T }> => {
  const m = new Map<string, { n: number; x: T }>();
  for (const x of xs) { const k = J(x), e = m.get(k); if (e) e.n++; else m.set(k, { n: 1, x }); }
  return m;
};
/** Elementos que sobran en `b` respecto de `a` (multiconjunto) */
const sobrantes = <T>(a: T[], b: T[]): T[] => {
  const ca = conteo(a), out: T[] = [];
  for (const [k, e] of conteo(b)) { const n = e.n - (ca.get(k)?.n || 0); for (let i = 0; i < n; i++) out.push(e.x); }
  return out;
};
const diffSet = (a: number[], b: number[]): { mas: number[]; menos: number[] } => ({ mas: b.filter(x => !a.includes(x)), menos: a.filter(x => !b.includes(x)) });

export interface ResultadoCambio { doc: Documento; /** id fusionado de actividad nueva → id que recibió en el proyecto */ nuevas: Map<number, number>; /** id fusionado de hito nuevo → id que recibió */ hitosNuevos: Map<number, number> }

/**
 * Aplica sobre `docProyecto` (el documento REAL y fresco) sólo lo que cambió entre `antes` y `despues`
 * (ambos con ids fusionados). Devuelve `docProyecto` (misma referencia) si no hay nada que escribir.
 * Lo que ya no exista en `docProyecto` se ignora. Un cambio de negocio a otro proyecto se ignora.
 */
export function aplicarCambioFusion(fusion: Fusion, clave: string, antes: Documento, despues: Documento, docProyecto: Documento): Documento {
  return aplicarCambioFusionDetalle(fusion, clave, antes, despues, docProyecto).doc;
}

export function aplicarCambioFusionDetalle(fusion: Fusion, clave: string, antes: Documento, despues: Documento, docProyecto: Documento): ResultadoCambio {
  const sinCambio: ResultadoCambio = { doc: docProyecto, nuevas: new Map(), hitosNuevos: new Map() };
  if (!hayCambios(antes, despues)) return sinCambio;
  const nombre = fusion.nombres.get(clave) ?? '';
  const aMap = new Map<number, number>(), hMap = new Map<number, number>();
  for (const [k, v] of fusion.origen) if (v.clave === clave) aMap.set(k, v.id);
  for (const [k, v] of fusion.origenHito) if (v.clave === clave) hMap.set(k, v.id);
  const nuevas = new Map<number, number>(), hitosNuevos = new Map<number, number>();

  let acts = docProyecto.actividades, hitos = docProyecto.hitos, notas = docProyecto.notas, imagenes = docProyecto.imagenes;
  let bit = docProyecto.bitacora, colores = docProyecto.coloresEtq, coloresNeg = docProyecto.coloresNeg;
  const trabajo = (): Documento => ({ ...docProyecto, actividades: acts, hitos, notas, imagenes, bitacora: bit, coloresEtq: colores, coloresNeg });
  let cambiado = false;
  const existeAct = (id: number | undefined): id is number => id !== undefined && acts.some(a => a.id === id);
  const existeHito = (id: number | undefined): id is number => id !== undefined && hitos.some(h => h.id === id);
  // Un negocio de OTRO proyecto no se aplica (no se mueve entre proyectos); uno sin prefijo conocido se toma como de este
  const ajeno = (n: string): boolean => [...fusion.nombres].some(([c, nom]) => c !== clave && sinPrefijo(nom, n) !== null);
  const negocio = (n: string): string | null => sinPrefijo(nombre, n) ?? (ajeno(n) ? null : n);
  const negociosH = (ns: string[]): string[] => [...new Set(ns.map(negocio).filter((x): x is string => !!x))];
  const setAct = (oid: number, fn: (a: Actividad) => Actividad) => {
    const i = acts.findIndex(a => a.id === oid);
    if (i < 0) return;
    const nuevo = fn(acts[i]);
    if (igual(nuevo, acts[i])) return;
    acts = acts.map((a, j) => (j === i ? nuevo : a)); cambiado = true;
  };
  const setHito = (oid: number, fn: (h: Hito) => Hito) => {
    const i = hitos.findIndex(h => h.id === oid);
    if (i < 0) return;
    const nuevo = fn(hitos[i]);
    if (igual(nuevo, hitos[i])) return;
    hitos = hitos.map((h, j) => (j === i ? nuevo : h)); cambiado = true;
  };
  const aplicaSet = (lista: number[], mas: number[], menos: number[]): number[] => {
    const r = lista.filter(x => !menos.includes(x));
    for (const x of mas) if (!r.includes(x)) r.push(x);
    return r;
  };
  const sinCampo = <T extends object>(o: T, k: keyof T): T => { const { [k]: _q, ...r } = o; void _q; return r as T; };

  /* ---- Hitos ---- */
  const hA = new Map(antes.hitos.map(h => [h.id, h])), hD = new Map(despues.hitos.map(h => [h.id, h]));
  for (const [id] of hA) {
    if (hD.has(id)) continue;
    const oid = hMap.get(id);
    if (!existeHito(oid)) continue;
    hitos = hitos.filter(h => h.id !== oid)
      .map(h => (h.depende?.includes(oid) ? (h.depende.length > 1 ? { ...h, depende: h.depende.filter(x => x !== oid) } : sinCampo(h, 'depende')) : h));
    acts = acts.map(a => (a.hito === oid ? sinCampo(a, 'hito') : a));
    cambiado = true;
  }
  const hNuevos = despues.hitos.filter(h => !hA.has(h.id));
  { // ids nuevos de hito sin reutilizar los que ya existen o a los que apunta una actividad
    let sig = siguienteIdHito({ hitos, actividades: acts });
    for (const h of hNuevos) { hMap.set(h.id, sig); hitosNuevos.set(h.id, sig); sig++; }
  }
  const depH = (xs: number[] | undefined): number[] => (xs || []).map(x => hMap.get(x)).filter((x): x is number => x !== undefined && (existeHito(x) || [...hitosNuevos.values()].includes(x)));
  for (const h of hNuevos) {
    const dep = depH(h.depende), n = { ...h, id: hMap.get(h.id)!, negocios: negociosH(h.negocios), ...(h.cambios ? { cambios: h.cambios.map(c => ({ ...c })) } : {}) } as Hito;
    if (dep.length) n.depende = dep; else delete n.depende;
    hitos = [...hitos, n]; cambiado = true;
  }
  for (const [id, a] of hA) {
    const d = hD.get(id), oid = hMap.get(id);
    if (!d || !existeHito(oid)) continue;
    setHito(oid, h => {
      let r = h;
      for (const k of ['nombre', 'fecha', 'cumplido', 'descripcion'] as const) if (a[k] !== d[k]) r = { ...r, [k]: d[k] };
      if (a.color !== d.color) r = d.color ? { ...r, color: d.color } : sinCampo(r, 'color');
      if (!igual(a.negocios, d.negocios)) r = { ...r, negocios: negociosH(d.negocios) };
      const { mas, menos } = diffSet(a.depende || [], d.depende || []);
      if (mas.length || menos.length) {
        const dep = aplicaSet(r.depende || [], depH(mas), depH(menos)).filter(x => x !== oid && (existeHito(x) || [...hitosNuevos.values()].includes(x)));
        r = dep.length ? { ...r, depende: dep } : sinCampo(r, 'depende');
      }
      const nuevosCambios = sobrantes(a.cambios || [], d.cambios || []);
      if (nuevosCambios.length) r = { ...r, cambios: [...(r.cambios || []), ...nuevosCambios] };
      return r;
    });
  }

  /* ---- Actividades ---- */
  const aA = new Map(antes.actividades.map(a => [a.id, a])), aD = new Map(despues.actividades.map(a => [a.id, a]));
  for (const [id] of aA) {
    if (aD.has(id)) continue;
    const oid = aMap.get(id);
    if (!existeAct(oid)) continue;
    acts = acts.filter(a => a.id !== oid).map(a => (a.depende.includes(oid) ? { ...a, depende: a.depende.filter(x => x !== oid) } : a));
    notas = notas.filter(n => n.act !== oid); imagenes = imagenes.filter(n => n.act !== oid);
    cambiado = true;
  }
  const aNuevas = despues.actividades.filter(a => !aA.has(a.id) && negocio(a.negocio) !== null);
  {
    let sig = siguienteId({ actividades: acts, bitacora: bit, notas });
    for (const a of aNuevas) { aMap.set(a.id, sig); nuevas.set(a.id, sig); sig++; }
  }
  const nuevosIds = new Set(nuevas.values());
  const okAct = (x: number | undefined): x is number => x !== undefined && (existeAct(x) || nuevosIds.has(x));
  const depA = (xs: number[]): number[] => xs.map(x => aMap.get(x)).filter(okAct);
  const hitoDe = (h: number | undefined): number | undefined => { const o = h === undefined ? undefined : hMap.get(h); return existeHito(o) ? o : undefined; };
  for (const a of aNuevas) {
    const n: Actividad = { ...a, id: aMap.get(a.id)!, negocio: negocio(a.negocio) ?? '', depende: [...new Set(depA(a.depende))], etiquetas: [...a.etiquetas] };
    if (a.subtareas) n.subtareas = a.subtareas.map(s => ({ ...s }));
    const h = hitoDe(a.hito);
    if (h !== undefined) n.hito = h; else delete n.hito;
    acts = [...acts, n]; cambiado = true;
  }
  for (const [id, a] of aA) {
    const d = aD.get(id), oid = aMap.get(id);
    if (!d || !existeAct(oid)) continue;
    setAct(oid, x => {
      let r = x;
      for (const k of ['actividad', 'tamano', 'prioridad', 'repite', 'responsable', 'inicio', 'fin', 'estado', 'terminada'] as const) if (a[k] !== d[k]) r = { ...r, [k]: d[k] };
      if (a.negocio !== d.negocio) { const n = negocio(d.negocio); if (n !== null) r = { ...r, negocio: n }; }
      const mas = d.etiquetas.filter(t => !a.etiquetas.includes(t)), menos = a.etiquetas.filter(t => !d.etiquetas.includes(t));
      if (mas.length || menos.length) r = { ...r, etiquetas: [...r.etiquetas.filter(t => !menos.includes(t)), ...mas.filter(t => !r.etiquetas.includes(t))] };
      const dd = diffSet(a.depende, d.depende);
      if (dd.mas.length || dd.menos.length) r = { ...r, depende: aplicaSet(r.depende, depA(dd.mas), depA(dd.menos)).filter(y => y !== oid && okAct(y)) };
      if (!igual(a.subtareas || [], d.subtareas || [])) r = d.subtareas?.length ? { ...r, subtareas: d.subtareas.map(s => ({ ...s })) } : sinCampo(r, 'subtareas');
      if (a.hito !== d.hito) { const h = hitoDe(d.hito); r = h !== undefined ? { ...r, hito: h } : sinCampo(r, 'hito'); }
      return r;
    });
  }

  /* ---- Notas e imágenes ---- */
  const aOrig = (id: number): number | undefined => { const o = aMap.get(id); return okAct(o) ? o : undefined; };
  const quita = <T extends { act: number }>(lista: T[], x: T, oid: number): T[] => {
    const i = lista.findIndex(y => y.act === oid && J({ ...y, act: 0 }) === J({ ...x, act: 0 }));
    return i < 0 ? lista : lista.filter((_, j) => j !== i);
  };
  const sincroniza = <T extends Nota | Imagen>(a: T[], d: T[], actual: T[]): T[] => {
    let r = actual;
    for (const x of sobrantes(d, a)) { const o = aOrig(x.act); if (o === undefined) continue; const q = quita(r, x, o); if (q !== r) { r = q; cambiado = true; } }
    for (const x of sobrantes(a, d)) { const o = aOrig(x.act); if (o === undefined) continue; r = [...r, { ...x, act: o }]; cambiado = true; }
    return r;
  };
  notas = sincroniza(antes.notas, despues.notas, notas);
  imagenes = sincroniza(antes.imagenes, despues.imagenes, imagenes);

  /* ---- Bitácora (sólo lo añadido) y colores de etiquetas ---- */
  if (despues.bitacora.length > antes.bitacora.length) {
    const nuevasE: EntradaBit[] = despues.bitacora.slice(antes.bitacora.length).map(e => ({ ...e, act: e.act === null ? null : (aOrig(e.act) ?? null) }));
    bit = [...bit, ...nuevasE]; cambiado = true;
  }
  if (!igual(antes.coloresEtq, despues.coloresEtq)) {
    const c = { ...colores };
    for (const k of Object.keys(despues.coloresEtq)) if (antes.coloresEtq[k] !== despues.coloresEtq[k] && c[k] !== despues.coloresEtq[k]) { c[k] = despues.coloresEtq[k]; cambiado = true; }
    for (const k of Object.keys(antes.coloresEtq)) if (!(k in despues.coloresEtq) && k in c) { delete c[k]; cambiado = true; }
    colores = c;
  }

  // colores de negocios: sólo los de este proyecto (la clave fusionada «Proyecto › Negocio» vuelve a su nombre real)
  const nA = antes.coloresNeg || {}, nD = despues.coloresNeg || {};
  if (!igual(nA, nD)) {
    const c = { ...(docProyecto.coloresNeg || {}) }; let ch = false;
    for (const k of Object.keys(nD)) { const r = sinPrefijo(nombre, k); if (r && nA[k] !== nD[k] && c[r] !== nD[k]) { c[r] = nD[k]; ch = true; } }
    for (const k of Object.keys(nA)) { const r = sinPrefijo(nombre, k); if (r && !(k in nD) && r in c) { delete c[r]; ch = true; } }
    if (ch) { coloresNeg = Object.keys(c).length ? c : undefined; cambiado = true; }
  }

  return cambiado ? { doc: trabajo(), nuevas, hitosNuevos } : sinCambio;
}
