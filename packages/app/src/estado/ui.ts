import { useCallback, useEffect, useMemo, useState } from 'react';
import { alternarFavsFusion, claveFavoritas, favsFusionadas, filtrosVacios, leerOrden, textoOrden, type Agrupar, type Filtros, type Fusion, type Orden } from '@mdexa/core';

export const VISTAS = { lista: 'Lista', gantt: 'Línea de tiempo', kanban: 'Tablero', cal: 'Calendario', mias: 'Mis actividades', carga: 'Carga' } as const;
export type Vista = keyof typeof VISTAS;
export type Tema = 'auto' | 'claro' | 'oscuro';
export const COLS_OPC = [['negocio', 'Negocio'], ['prioridad', 'Prioridad'], ['tamano', 'Tamaño'], ['responsable', 'Responsable'], ['inicio', 'Inicio'], ['fin', 'Fin'], ['estado', 'Estado']] as const;

const leer = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sin almacenamiento local */ } };

const AGRUPARES = ['', 'negocio', 'responsable', 'prioridad', 'estado', 'etiqueta', 'hito', 'proyecto'];
const LISTAS = ['neg', 'resp', 'est', 'tam', 'pri', 'etq', 'hito'] as const;
/** Lo que se guarda de la barra de filtros ("Mostrar backlog" va aparte: vale para todos los archivos) */
export const textoFiltros = (f: Filtros): string | null =>
  (f.texto || LISTAS.some(k => f[k].length) ? JSON.stringify({ texto: f.texto, ...Object.fromEntries(LISTAS.map(k => [k, f[k]])) }) : null);
export function leerFiltros(txt: string | null, verBacklog: boolean): Filtros {
  const f = { ...filtrosVacios(), verBacklog };
  try {
    const g = JSON.parse(txt || '{}') as Record<string, unknown>;
    if (typeof g.texto === 'string') f.texto = g.texto;
    for (const k of LISTAS) { const v = g[k]; if (Array.isArray(v)) f[k] = v.filter((x): x is string => typeof x === 'string'); }
  } catch { /* guardado ilegible: sin filtros */ }
  return f;
}

/** En el Portafolio las favoritas se guardan por proyecto con el id original: `llaves` dice con qué clave guarda cada proyecto (la de su vista normal) */
export interface FavsPortafolio { fusion: Fusion; llaves: ReadonlyMap<string, string> }
const leerSet = (clave: string): Set<number> => { try { return new Set(JSON.parse(leer(clave) || '[]')); } catch { return new Set(); } };

/** Preferencias de pantalla; se recuerdan en este navegador con las mismas claves que el HTML original */
export function useUI(archivo: string, proyecto: string, pf?: FavsPortafolio) {
  const [vista, setVistaS] = useState<Vista>(() => { const v = leer('mdexa.vista') as Vista; return v in VISTAS ? v : 'lista'; });
  const [agrupar, setAgruparS] = useState<Agrupar>(() => { const v = leer('mdexa.agrupar'); return v !== null && AGRUPARES.includes(v) ? (v as Agrupar) : 'negocio'; });
  // Portafolio: cómo se agrupa se recuerda por portafolio; sin elección guardada se agrupa por proyecto
  const claveAgrupar = pf ? `mdexa.agrupar|${archivo}` : '';
  const [agruparPf, setAgruparPf] = useState<{ clave: string; v: Agrupar | null }>({ clave: '', v: null });
  if (claveAgrupar && agruparPf.clave !== claveAgrupar) { const g = leer(claveAgrupar); setAgruparPf({ clave: claveAgrupar, v: g !== null && AGRUPARES.includes(g) ? (g as Agrupar) : null }); }
  // La búsqueda y los filtros se recuerdan por archivo, para que recargar la página no los pierda
  const claveFiltros = archivo ? `mdexa.filtros|${archivo}` : '';
  const [guardados, setGuardados] = useState(() => ({ clave: '', f: { ...filtrosVacios(), verBacklog: leer('mdexa.verBacklog') !== '0' } }));
  if (claveFiltros && guardados.clave !== claveFiltros) setGuardados({ clave: claveFiltros, f: leerFiltros(leer(claveFiltros), guardados.f.verBacklog) });
  const filtros = guardados.f;
  const [orden, setOrdenS] = useState<Orden[]>(() => leerOrden(leer('mdexa.orden')));
  const [colapsados, setColapsados] = useState<Set<string>>(new Set());
  const [colsOcultas, setColsOcultas] = useState<Set<string>>(() => { try { return new Set(JSON.parse(leer('mdexa.colsOcultas') || '[]')); } catch { return new Set(); } });
  const [compacto, setCompactoS] = useState(() => leer('mdexa.panelCompacto') === '1');
  const [tema, setTemaS] = useState<Tema>(() => { const t = leer('mdexa.tema'); return t === 'claro' || t === 'oscuro' ? t : 'auto'; });
  const [zoom, setZoomS] = useState<'dia' | 'semana' | 'mes'>(() => { const z = leer('mdexa.zoom'); return z === 'dia' || z === 'mes' ? z : 'semana'; });
  const [persona, setPersonaS] = useState(() => leer('mdexa.persona') || '');
  const [verAvance, setVerAvanceS] = useState(() => leer('mdexa.verAvance') === '1');
  const [metaCompacta, setMetaCompactaS] = useState(() => leer('mdexa.metaCompacta') === '1');
  const [unidadAvance, setUnidadAvanceS] = useState<'act' | 'h'>(() => (leer('mdexa.avanceUnidad') === 'h' ? 'h' : 'act'));
  const claveFavs = claveFavoritas(archivo, proyecto);
  const [favs, setFavs] = useState<Set<number>>(new Set());
  useEffect(() => { try { setFavs(new Set(JSON.parse(leer(claveFavs) || '[]'))); } catch { setFavs(new Set()); } }, [claveFavs]);
  // Portafolio: favoritas por proyecto (id original), leídas con la clave de la vista normal de cada archivo
  const [porClave, setPorClave] = useState<ReadonlyMap<string, ReadonlySet<number>>>(new Map());
  const llavesTxt = pf ? [...pf.llaves].map(([k, v]) => k + '\0' + v).join('\n') : '';
  useEffect(() => { setPorClave(new Map(llavesTxt ? llavesTxt.split('\n').map(l => { const [k, v] = l.split('\0'); return [k!, leerSet(v!)] as const; }) : [])); }, [llavesTxt]);
  const favsPf = useMemo(() => (pf ? favsFusionadas(pf.fusion, porClave) : null), [pf?.fusion, porClave]);   // eslint-disable-line react-hooks/exhaustive-deps
  const cambiarFavsPf = useCallback((ids: number[]) => {
    if (!pf) return;
    const cambios = alternarFavsFusion(pf.fusion, porClave, ids);
    for (const [k, v] of cambios) { const llave = pf.llaves.get(k); if (llave) guardar(llave, JSON.stringify([...v])); }
    setPorClave(new Map([...porClave, ...cambios]));
  }, [pf?.fusion, llavesTxt, porClave]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tema === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = tema;
  }, [tema]);

  const act = useMemo(() => ({
    setVista: (v: Vista) => { setVistaS(v); guardar('mdexa.vista', v); },
    setFiltros: (p: Partial<Filtros>) => {
      if (p.verBacklog !== undefined) guardar('mdexa.verBacklog', p.verBacklog ? '1' : '0');
      setGuardados(s => { const f = { ...s.f, ...p }; if (s.clave) guardar(s.clave, textoFiltros(f)); return { ...s, f }; });
    },
    limpiarFiltros: () => setGuardados(s => { const f = { ...filtrosVacios(), verBacklog: s.f.verBacklog }; if (s.clave) guardar(s.clave, null); return { ...s, f }; }),
    setOrden: (o: Orden[]) => { setOrdenS(o); guardar('mdexa.orden', textoOrden(o) === 'inicio' ? null : textoOrden(o)); },
    alternarGrupo: (g: string) => setColapsados(s => { const n = new Set(s); if (n.has(g)) n.delete(g); else n.add(g); return n; }),
    abrirGrupo: (g: string) => setColapsados(s => { const n = new Set(s); n.delete(g); return n; }),
    setCol: (k: string, visible: boolean) => setColsOcultas(s => { const n = new Set(s); if (visible) n.delete(k); else n.add(k); guardar('mdexa.colsOcultas', n.size ? JSON.stringify([...n]) : null); return n; }),
    mostrarTodasCols: () => { setColsOcultas(new Set()); guardar('mdexa.colsOcultas', null); },
    setCompacto: (c: boolean) => { setCompactoS(c); guardar('mdexa.panelCompacto', c ? '1' : '0'); },
    setTema: (t: Tema) => { setTemaS(t); guardar('mdexa.tema', t === 'auto' ? null : t); },
    setZoom: (z: 'dia' | 'semana' | 'mes') => { setZoomS(z); guardar('mdexa.zoom', z); },
    setVerAvance: (v: boolean) => { setVerAvanceS(v); guardar('mdexa.verAvance', v ? '1' : '0'); },
    setMetaCompacta: (v: boolean) => { setMetaCompactaS(v); guardar('mdexa.metaCompacta', v ? '1' : '0'); },
    setUnidadAvance: (u: 'act' | 'h') => { setUnidadAvanceS(u); guardar('mdexa.avanceUnidad', u); },
    setPersona: (p: string) => { setPersonaS(p); guardar('mdexa.persona', p); },
  }), []);

  const setAgrupar = useCallback((a: Agrupar) => {
    if (claveAgrupar) { setAgruparPf({ clave: claveAgrupar, v: a }); guardar(claveAgrupar, a); } else { setAgruparS(a); guardar('mdexa.agrupar', a); }
  }, [claveAgrupar]);

  const alternarFavNormal = useCallback((id: number) => setFavs(s => {
    const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id);
    guardar(claveFavs, JSON.stringify([...n])); return n;
  }), [claveFavs]);

  const alternarFavsNormal = useCallback((ids: number[]) => setFavs(s => {
    const n = new Set(s), quitar = ids.every(i => s.has(i));
    ids.forEach(i => (quitar ? n.delete(i) : n.add(i)));
    guardar(claveFavs, JSON.stringify([...n])); return n;
  }), [claveFavs]);

  const alternarFav = useCallback((id: number) => (pf ? cambiarFavsPf([id]) : alternarFavNormal(id)), [pf, cambiarFavsPf, alternarFavNormal]);
  const alternarFavs = useCallback((ids: number[]) => (pf ? cambiarFavsPf(ids) : alternarFavsNormal(ids)), [pf, cambiarFavsPf, alternarFavsNormal]);

  return { alternarFavs, vista, agrupar: pf ? agruparPf.v ?? 'proyecto' : agrupar, setAgrupar, filtros, orden, colapsados, colsOcultas, compacto, tema, zoom, persona, favs: favsPf ?? favs, alternarFav, verAvance, unidadAvance, metaCompacta, ...act };
}
export type UI = ReturnType<typeof useUI>;
